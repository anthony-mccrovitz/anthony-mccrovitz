import { Tokenizer } from '@huggingface/tokenizers'
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'

type Scores = { entailment: number; neutral: number; contradiction: number }

// Only requests for these static files leave this origin. The two strings
// are processed in memory. No account, prompt, or analytics request is needed.
const revision = '8b0ea66ab7b190bba77418ba03b67d69cfc9a1ee'
const root = 'https://huggingface.co/Xenova/mobilebert-uncased-mnli/resolve/' + revision + '/'
type Asset = 'tokenizer.json' | 'tokenizer_config.json' | 'onnx/model_quantized.onnx'

async function load(): Promise<{ tokenizer: Tokenizer; session: InferenceSession }> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 120000)
  async function get(name: Asset) {
    const response = await fetch(root + name, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    if (!response.ok) throw new Error('Download failed')
    return response
  }
  let tokenizer: Tokenizer
  let weights: ArrayBuffer
  try {
    const [rules, config, binary] = await Promise.all([
      get('tokenizer.json').then((r) => r.json()),
      get('tokenizer_config.json').then((r) => r.json()),
      get('onnx/model_quantized.onnx').then((r) => r.arrayBuffer()),
    ])
    if (binary.byteLength !== 26967165) throw new Error('Incomplete model')
    tokenizer = new Tokenizer(rules, config)
    weights = binary
  } catch {
    controller.abort()
    throw new Error(
      'Could not download MobileBERT from Hugging Face. Check your connection and retry.'
    )
  } finally {
    clearTimeout(timeout)
  }
  // Single-threaded execution works without SharedArrayBuffer or worker scripts.
  env.wasm.numThreads = 1
  env.wasm.wasmPaths = { wasm: new URL('./ort-wasm-simd-threaded.wasm', import.meta.url).href }
  try {
    const session = await InferenceSession.create(new Uint8Array(weights), {
      executionProviders: ['wasm'],
    })
    return { tokenizer, session }
  } catch {
    throw new Error(
      'Could not start MobileBERT. Reload the page in a browser with WebAssembly SIMD enabled.'
    )
  }
}

let ready: ReturnType<typeof load> | undefined

export async function infer(source: string, rewrite: string): Promise<Scores> {
  if (!source.trim() || !rewrite.trim()) throw new Error('Enter both the source and the rewrite.')
  ready ??= load().catch((error) => {
    ready = undefined
    throw error
  })
  const { tokenizer, session } = await ready
  // BERT uses [CLS] premise [SEP] hypothesis [SEP], with a separate segment ID
  // for the hypothesis. Never silently truncate the evidence or the claim.
  const pair = tokenizer.encode(source, {
    text_pair: rewrite,
    add_special_tokens: true,
    return_token_type_ids: true,
  })
  if (pair.ids.length > 512) {
    throw new Error(
      'The pair exceeds MobileBERT’s 512-token limit. Try one shorter bullet at a time.'
    )
  }
  const tensor = (values: number[]) =>
    new Tensor('int64', BigInt64Array.from(values, BigInt), [1, values.length])
  try {
    const output = await session.run({
      input_ids: tensor(pair.ids),
      attention_mask: tensor(pair.attention_mask),
      token_type_ids: tensor(pair.token_type_ids),
    })
    // Label order comes from config.json at the pinned revision.
    const logits = output.logits?.data
    if (!(logits instanceof Float32Array) || logits.length !== 3 || !logits.every(Number.isFinite))
      throw new Error('Unexpected model output')
    const max = Math.max(...logits)
    const values = Array.from(logits, (x) => Math.exp(x - max))
    const sum = values.reduce((a, b) => a + b, 0)
    return { entailment: values[0] / sum, neutral: values[1] / sum, contradiction: values[2] / sum }
  } catch {
    throw new Error(
      'MobileBERT could not score this pair. Try a shorter example or reload the page.'
    )
  }
}
