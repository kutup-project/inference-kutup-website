// Serving recipes. Every command, figure and date here is taken from the
// kutup-inference repository (SERVING.md, README.md, PERFORMANCE.md,
// DOCKERHUB.md, qwen4/README.md, vnext/RESULTS.md); `sources` on each recipe
// names the files. When those change, change this file: the site has no other
// copy of the data. /api/recipes.json serves it as JSON.

export type Status = 'recommended' | 'stable' | 'experimental'
export type HardwareId = '1x-r9700' | '2x-r9700'

export interface Metric {
  label: string
  value: string
}

export interface Step {
  title: string
  code: string
  note?: string
}

/** A headline speed: the value and what it was measured on. */
export interface Speed {
  value: string
  at: string
}

export interface KvOffloadSpec {
  /** Tensor-parallel degree (total RAM = per-worker --kv-offloading-size * tp). */
  tp: number
  /** Pure-VRAM KV token pool without CPU offload. */
  vramTokens: number
  /** Approximate extra KV tokens per total GB of host DDR5 RAM. */
  tokensPerGb: number
  /** Initial total host RAM offload in GB shown in the slider. */
  defaultRamGb: number
  /** Maximum slider value in total GB. */
  maxRamGb: number
  /** Target context length for concurrency multiplier display. */
  contextTokens: number
}

export interface HardwareConfig {
  id: HardwareId
  /** Prompt reading speed; absent when not measured on this hardware. */
  prefill?: Speed
  /** Generation speed of one stream; absent when not measured on this hardware. */
  decode?: Speed
  /** Available KV-cache token pool; absent when not measured on this hardware. */
  kvPool?: Speed
  /** Optional interactive Host RAM KV offload estimator for Docker Run. */
  kvOffload?: KvOffloadSpec
  /** Engine and image this configuration runs. */
  engine: string
  context: string
  /** Requests served at once. */
  concurrency?: string
  serve: Step[]
  /** Measured results; empty when this configuration has not been benchmarked. */
  metrics: Metric[]
  /** When and how the metrics were taken. */
  measured?: string
  notes?: string[]
}

export interface Recipe {
  slug: string
  name: string
  family: string
  /** Hugging Face id of the checkpoint the recipe serves. */
  checkpoint: string
  /** Drafter used for speculative decoding, if any. */
  drafter?: string
  params: string
  precision: string[]
  modality: 'Text' | 'Multimodal'
  status: Status
  /** Uncensored / abliterated community derivative (shown under the Uncensored tab). */
  uncensored?: boolean
  summary: string
  /** Name clients send in the `model` field. */
  servedName: string
  /** Disk the recipe needs, as documented. */
  disk?: string
  setup: Step[]
  hardware: HardwareConfig[]
  /** Optional extra table (e.g. per-category speed). */
  table?: { caption: string; head: string[]; rows: string[][] }
  notes: string[]
  sources: string[]
  updated: string
}

export const HARDWARE: Record<HardwareId, { label: string; short: string }> = {
  '1x-r9700': { label: '1× Radeon AI PRO R9700', short: '1× R9700' },
  '2x-r9700': { label: '2× Radeon AI PRO R9700 (TP=2)', short: '2× R9700' },
}

export const STATUS: Record<Status, { label: string; hint: string }> = {
  recommended: { label: 'Recommended', hint: 'Our pick: tested end to end and measured. Start here.' },
  stable: { label: 'Stable', hint: 'Tested and documented; not the default.' },
  experimental: { label: 'Experimental', hint: 'Works and is measured, but new: expect changes.' },
}

const CLONE = `git clone https://github.com/kutup-project/kutup-inference
cd kutup-inference`

const KUTUP_IMAGE = 'ghcr.io/kutup-project/kutup-inference-rocm:v0.36.0-gfx1201'

export const recipes: Recipe[] = [
  {
    slug: 'qwen3.8-27b-mxfp4',
    name: 'Qwen3.8-27B MXFP4',
    family: 'Qwen',
    checkpoint: 'amd/Qwen3.8-27B-Quark-AWQ-MXFP4',
    drafter: 'tcclaviger/Qwen3.8-27B-DFlash2-FP8',
    params: '27B dense',
    precision: ['mxfp4', 'fp8 drafter'],
    modality: 'Multimodal',
    status: 'stable',
    summary:
      "AMD's native 4-bit MXFP4 release of Qwen3.8-27B with a DFlash2 FP8 drafter (7 draft tokens) on vLLM v0.34.0.",
    servedName: 'Qwen3.8',
    disk: 'about 60 GiB (~40 GiB downloaded; the 19 GiB source checkpoint can be deleted after setup)',
    setup: [
      { title: 'Clone', code: CLONE },
      {
        title: 'Set up once',
        code: './setup-mxfp4.sh',
        note: 'Checks the host, pulls the image, downloads the checkpoint, rewrites its MTP head to FP8 (~15 minutes) and fetches the drafter. Everything lands in ~/models; MODELS=/elsewhere changes that.',
      },
      {
        title: 'Host settings (optional)',
        code: 'cp local.env.example local.env   # MODELS, MODEL, PORT, ...',
        note: 'With no local.env the defaults are ~/models, Qwen3.8 and port 8080.',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        prefill: { value: '4,773 tok/s', at: '~6K-token prompt' },
        decode: { value: '224.3 tok/s', at: 'one stream' },
        kvPool: { value: '~940K tok', at: '2× 32 GB' },
        engine: 'vLLM v0.34.0 with the repo overlay (vnext/)',
        context: '262,144 tokens',
        concurrency: '4 requests (MAXSEQS)',
        serve: [
          { title: 'Start', code: './up.sh      # waits until the server answers' },
          { title: 'Stop', code: './down.sh    # and shows the cards’ memory is free' },
        ],
        metrics: [
          { label: 'Generation, one stream', value: '224.3 tok/s' },
          { label: 'First token, short prompt', value: '53 ms' },
          { label: '8 requests at once (total)', value: '572.8 tok/s' },
          { label: 'Prefill, ~6K-token prompt', value: '4,773 tok/s' },
          { label: 'KV cache', value: '~940,000 tokens' },
          { label: 'GSM8K (500q, greedy)', value: '97.8%' },
        ],
        measured:
          'BetterBench on the 0.9.3 engine, 2026-08-30. The v0.34.0 server started by up.sh matches this decode speed with 2–4% slower prefill.',
      },
      {
        id: '1x-r9700',
        prefill: { value: '2,720 tok/s', at: '~6K-token prompt' },
        decode: { value: '137.7 tok/s', at: 'one stream' },
        kvPool: { value: '~200K tok', at: '1× 32 GB' },
        engine: 'Image stilldeadcode/vllm-radiance:0.9.3, single-GPU profile',
        context: '220,000 tokens',
        concurrency: '3 requests',
        serve: [
          { title: 'Start', code: './up.sh            # one card found: picks the single-GPU profile' },
          { title: 'One card on a two-card host', code: 'CARDS=1 ./up.sh' },
          { title: 'Stop', code: './down.sh' },
        ],
        metrics: [
          { label: 'Generation, one stream', value: '137.7 tok/s' },
          { label: 'First token, short prompt', value: '95 ms' },
          { label: '8 requests at once (total)', value: '416.3 tok/s' },
          { label: 'Prefill, ~6K-token prompt', value: '2,720 tok/s' },
          { label: 'KV cache', value: '~200,000 tokens' },
        ],
        measured: 'BetterBench, 2026-09-16, at a 210 W power cap with 65,536 context.',
        notes: [
          'vLLM v0.34.0 also runs on one card (ONE_CARD=vnext ./up.sh) and is correct, but decodes slower: 93.5 vs 102 tok/s for one stream. Until that gap is closed, 0.9.3 remains the default single-card engine.',
        ],
      },
    ],
    notes: [
      'The first start compiles kernels: allow 5-15 minutes. Later starts take about two.',
      'Default sampling for requests that do not set their own: temperature 0.7.',
      'Qwen3.6 and Qwen3.8-MXFP4 are accepted as aliases of the served name.',
      './up.sh --print shows the container command without starting anything.',
    ],
    sources: ['SERVING.md', 'README.md'],
    updated: '2026-11-23',
  },
  {
    slug: 'daisyrose-27b-mxfp4',
    name: 'DaisyRose-27B MXFP4',
    family: 'DaisyRose',
    checkpoint: 'abhinand/DaisyRose-27B-Quark-AWQ-MXFP4',
    drafter: 'tcclaviger/Qwen3.8-27B-DFlash2-FP8',
    params: '27B dense (Qwen3.8 fine-tune)',
    precision: ['mxfp4', 'fp8 drafter'],
    modality: 'Multimodal',
    status: 'stable',
    summary:
      "RadixArk's DaisyRose-27B, a fine-tune of Qwen3.8-27B, as a Quark AWQ MXFP4 checkpoint. Same engines, drafter and port as Qwen3.8; switch with one setting.",
    servedName: 'DaisyRose-27B',
    setup: [
      { title: 'Clone', code: CLONE },
      {
        title: 'Set up once',
        code: 'MODEL=daisyrose ./setup-mxfp4.sh',
        note: 'DaisyRose already ships its MTP head in FP8, so setup reuses it directly.',
      },
      {
        title: 'Select the model',
        code: 'cp local.env.example local.env\n# then set MODEL=daisyrose in local.env',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        prefill: { value: '5,600 tok/s', at: '8K-token prompt' },
        decode: { value: '171.3 tok/s', at: 'one stream, T=0' },
        kvPool: { value: '~840K tok', at: '2× 32 GB' },
        engine: 'vLLM v0.34.0 with the repo overlay (vnext/)',
        context: '262,144 tokens',
        concurrency: '4 requests (MAXSEQS)',
        serve: [
          { title: 'Start', code: './up.sh' },
          { title: 'Stop', code: './down.sh' },
        ],
        metrics: [
          { label: 'Generation, one stream (T=0)', value: '171.3 tok/s' },
          { label: 'Generation, one stream (T=1)', value: '157.6 tok/s' },
          { label: 'Decode step', value: '~24.7 ms' },
          { label: 'Prefill at 8K tokens', value: '5,600 tok/s' },
          { label: 'Prefill at 250K tokens', value: '3,000 tok/s' },
          { label: 'KV cache', value: '~840,000 tokens' },
        ],
        measured: 'vLLM v0.34.0, 2026-11-23 (vnext/RESULTS.md).',
      },
      {
        id: '1x-r9700',
        engine: 'Image stilldeadcode/vllm-radiance:0.9.3, single-GPU profile',
        context: '220,000 tokens',
        concurrency: '3 requests',
        serve: [
          { title: 'Start', code: './up.sh' },
          { title: 'Stop', code: './down.sh' },
        ],
        metrics: [],
        notes: ['Runs on the same one-card engine as Qwen3.8-27B; not benchmarked separately.'],
      },
    ],
    notes: [
      'Default sampling: temperature 1.0 (RadixArk’s recommendation with thinking on). GEN in local.env changes it.',
      'To switch back and forth: set MODEL=daisyrose or MODEL=qwen3.8 in local.env, then ./down.sh && ./up.sh.',
      'Kutup also publishes its own AWQ MXFP4 quantization of DaisyRose-27B: kutup-project/DaisyRose-27B-Quark-AWQ-MXFP4. The setup script downloads the checkpoint named above.',
    ],
    sources: ['SERVING.md', 'vnext/RESULTS.md'],
    updated: '2026-11-23',
  },
  {
    slug: 'qwen4-35b-a3b-mxfp4',
    name: 'Qwen4-35B-A3B MXFP4',
    family: 'Qwen',
    checkpoint: 'kutup-project/Qwen4-35B-A3B-Quark-MXFP4-FP8Attn-FP8PLE',
    drafter: 'kutup-project/Qwen4-35B-A3B-Dflash2-FP8',
    params: '35B total, 3B active (MoE)',
    precision: ['mxfp4', 'fp8 attention', 'fp8 kv', 'fp8 ple', 'fp8 drafter'],
    modality: 'Multimodal',
    status: 'stable',
    summary:
      "Kutup's compact 44.4 GB MXFP4 + FP8-attention + FP8-PLE quantization of Qwen4-35B-A3B with calibrated FP8 QSA KV scales and an FP8 DFlash2 drafter (K=7), on native gfx1201 kernels. 3.3× faster than stock vLLM qwen4 on 2× R9700 and fits on 1× R9700 with ≤34 GB host RAM.",
    servedName: 'Qwen4-35B-A3B',
    disk: 'about 44.4 GB for the checkpoint (~19 GiB pinned host RAM per worker), ~534 MB for the FP8 drafter, plus the container image',
    setup: [
      { title: 'Clone', code: CLONE },
      {
        title: 'Download the checkpoint and the drafter',
        code: `hf download kutup-project/Qwen4-35B-A3B-Quark-MXFP4-FP8Attn-FP8PLE \\
  --local-dir ~/models/Qwen4-35B-A3B-Quark-MXFP4-FP8Attn-FP8PLE
hf download kutup-project/Qwen4-35B-A3B-Dflash2-FP8 \\
  --local-dir ~/models/Qwen4-35B-A3B-Dflash2-FP8`,
        note: 'About 45 GB total (down from 65 GB via native FP8 PLE): MXFP4 MoE backbone, Quark per-channel FP8 attention projections (130 GDN+QSA linears), calibrated FP8 QSA KV scales, FP8 per-layer n-gram table (~19 GiB pinned RAM), and a 534 MB FP8 DFlash2 drafter. Needs the Hugging Face CLI on the host.',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        prefill: { value: '13,082 tok/s', at: '50K-token cold prompt (3.80s)' },
        decode: { value: '221.5 tok/s', at: 'one stream, T=0' },
        kvPool: { value: '2.34M tok', at: 'w/ KV_MEM (1.44M default)' },
        kvOffload: { tp: 2, vramTokens: 1_440_000, tokensPerGb: 76_000, defaultRamGb: 64, maxRamGb: 160, contextTokens: 1_048_576 },
        engine: 'vllm/vllm-openai-rocm:v0.36.0 with the qwen4/ overlay',
        context: '1,048,576 tokens (auto)',
        concurrency: '8 requests (MAXSEQS)',
        serve: [
          {
            title: 'Docker Run (one command, no repo clone)',
            code: `docker run -d --name kutup-qwen4 \\
  --privileged --ipc=host --network=host --shm-size=16g \\
  --device=/dev/kfd --device=/dev/dri \\
  -v ~/.cache/huggingface:/root/.cache/huggingface \\
  -e ROCR_VISIBLE_DEVICES=0,1 \\
  -e RADIANCE_EMBED_HOST=0 -e RADIANCE_DYNAMIC_WIDTH=0 \\
  ${KUTUP_IMAGE} \\
  vllm serve kutup-project/Qwen4-35B-A3B-Quark-MXFP4-FP8Attn-FP8PLE \\
    --served-model-name Qwen4-35B-A3B \\
    --host 0.0.0.0 --port 8080 --trust-remote-code \\
    --tensor-parallel-size 2 --gpu-memory-utilization 0.90 \\
    --max-num-seqs 8 --max-num-batched-tokens 8192 \\
    --kv-cache-dtype fp8 --attention-config.indexer_kv_dtype fp8 \\
    --mamba-cache-dtype bfloat16 --mamba-ssm-cache-dtype float16 \\
    --enable-prefix-caching --enable-prompt-tokens-details \\
    --kv-offloading-backend native --kv-offloading-size 32 \\
    --reasoning-parser qwen4 --enable-auto-tool-choice --tool-call-parser qwen4 \\
    --speculative-config '{"method":"dflash","model":"kutup-project/Qwen4-35B-A3B-Dflash2-FP8","num_speculative_tokens":7,"kv_cache_dtype":"bfloat16","attention_backend":"TRITON_ATTN","draft_sample_method":"greedy"}'`,
            note: 'Pre-baked gfx1201 HIP kernels + overlay — no git clone or hipcc build needed. Checkpoints download automatically into ~/.cache/huggingface.',
          },
          {
            title: 'From repo (recommended defaults)',
            code: './qwen4/serve.sh',
            note: 'Uses ~/models by default (MODELS=/path to override), auto full 1M context, 64 GiB DDR5 L2 KV offload (KV_OFFLOAD_GB=64), and FP16 GDN SSM state. Native gfx1201 kernels build once into ~/.cache/radiance-qwen4/.',
          },
          {
            title: 'Max KV pool on 2×32 GB R9700 (2.34M tokens / 8.94× @ 262K)',
            code: 'KV_MEM=15500000000 CHUNK=4096 ./qwen4/serve.sh',
            note: 'Reserves 14.44 GiB/GPU for KV cache with 1,216-token hybrid blocks, keeping multiple 100K–200K sessions hot in prefix cache.',
          },
          {
            title: 'Exact BF16 PLE variant (≥128 GB RAM hosts, zero n-gram quant loss)',
            code: 'MODEL=Qwen4-35B-A3B-Quark-MXFP4-FP8Attn-BF16PLE ./qwen4/serve.sh',
            note: 'Same ~23.9 GB VRAM footprint and FP8 attention speed as FP8PLE, keeping the 128 CPU-offloaded PLE shards in exact BF16 (64.9 GB).',
          },
          {
            title: 'Abliterated variant (OrcaRouter base, BF16 PLE or FP8 PLE)',
            code: 'MODEL=Qwen4-35B-A3B-abliterated-Quark-MXFP4-FP8Attn-BF16PLE ./qwen4/serve.sh',
          },
          { title: 'Native MTP-3 instead of DFlash2', code: 'DRAFTER=mtp ./qwen4/serve.sh' },
          {
            title: 'BF16-attention fallback checkpoint',
            code: 'MODEL=Qwen4-35B-A3B-Quark-MXFP4 DRAFTER=Qwen4-35B-A3B-Dflash2 ./qwen4/serve.sh',
          },
        ],
        metrics: [
          { label: 'Generation, one stream (T=0 / T=1)', value: '221.5 / 192.1 tok/s' },
          { label: '8 concurrent streams (total / per stream)', value: '563.8 / 92.0 tok/s' },
          { label: 'Decode step (50K–208K ctx)', value: '13.8–14.4 ms' },
          { label: 'Cold prefill (50K / 118K ctx)', value: '13.1K / 12.9K tok/s' },
          { label: 'Cached TTFT (50K / 208K ctx)', value: '0.11s / 0.14s' },
          { label: 'KV pool (default / KV_MEM)', value: '1.44M / 2.34M tokens' },
        ],
        measured:
          '18-prompt speculative-decoding suite + 50K/118K/208K long-context tests on 2× R9700 (PCIe Gen5 x8), 2026-12-07. Stock vLLM qwen4 image on the same cards: 67.5 tok/s (3.3× slower). Functional tests (tools, vision, JSON schema, reasoning, thinking off) all pass; prefix-cache correctness 3/3 at 11.8K; exact needle retrieval 3/3 at 50K, 118K, and 208K.',
      },
      {
        id: '1x-r9700',
        prefill: { value: '8,484 tok/s', at: '34K-token cold prompt (4.06s)' },
        decode: { value: '177.7 tok/s', at: 'one stream, T=0' },
        kvPool: { value: '249K tok', at: '3.1 GiB KV, 200K ctx' },
        engine: 'vllm/vllm-openai-rocm:v0.36.0 with qwen4/serve-tp1.sh',
        context: '204,800 tokens',
        concurrency: '1 request (MAXSEQS)',
        serve: [
          {
            title: 'Docker Run (1× R9700, 200K ctx, ≤34 GB RAM)',
            code: `docker run -d --name kutup-qwen4 \\
  --privileged --ipc=host --network=host --shm-size=16g \\
  --device=/dev/kfd --device=/dev/dri \\
  -v ~/.cache/huggingface:/root/.cache/huggingface \\
  -e ROCR_VISIBLE_DEVICES=0 -e HIP_VISIBLE_DEVICES=0 \\
  -e RADIANCE_EMBED_HOST=0 -e RADIANCE_DYNAMIC_WIDTH=0 \\
  ${KUTUP_IMAGE} \\
  vllm serve kutup-project/Qwen4-35B-A3B-Quark-MXFP4-FP8Attn-FP8PLE \\
    --served-model-name Qwen4-35B-A3B \\
    --host 0.0.0.0 --port 8080 --trust-remote-code \\
    --tensor-parallel-size 1 --max-model-len 204800 \\
    --max-num-seqs 1 --max-num-batched-tokens 4096 \\
    --kv-cache-dtype fp8 --attention-config.indexer_kv_dtype fp8 \\
    --mamba-cache-dtype bfloat16 --mamba-ssm-cache-dtype float16 \\
    --enable-prefix-caching --limit-mm-per-prompt '{"video":0}' \\
    --reasoning-parser qwen4 --enable-auto-tool-choice --tool-call-parser qwen4 \\
    --speculative-config '{"method":"dflash","model":"kutup-project/Qwen4-35B-A3B-Dflash2-FP8","num_speculative_tokens":7,"kv_cache_dtype":"bfloat16","attention_backend":"TRITON_ATTN","draft_sample_method":"greedy"}'`,
          },
          {
            title: 'From repo (1× R9700, 200K ctx, images on, ≤34 GB RAM)',
            code: 'WAIT=1 ./qwen4/serve-tp1.sh',
            note: 'Uses FP8Attn-FP8PLE (~25.4 GiB total RAM), FP16 GDN SSM, 3.1 GiB KV (249,029 tokens), VIDEO=0, and IMG_MAX_PIXELS=4194304.',
          },
          { title: 'Text-only (drop vision tower)', code: 'TEXT_ONLY=1 WAIT=1 ./qwen4/serve-tp1.sh' },
        ],
        metrics: [
          { label: 'Generation, one stream (T=0)', value: '177.7 tok/s' },
          { label: 'Generation, one stream (T=1)', value: '158.5 tok/s' },
          { label: 'Math / Code (T=0)', value: '317.5 / 232.3 tok/s' },
          { label: 'Prefill (34K cold / cached)', value: '8,484 tok/s / 0.11s' },
          { label: 'KV pool (3.1 GiB)', value: '249,029 tokens' },
          { label: 'VRAM weights / Host RAM', value: '21.8 GiB / 25.4 GiB' },
        ],
        measured:
          '18-prompt speculative-decoding suite + 34.4K prefill + functest.py (ALL PASS) on 1× R9700 (TP=1, FP8Attn-FP8PLE + DFlash2-FP8 + FP16 SSM, 200K context, images enabled), 2026-12-07.',
      },
    ],
    table: {
      caption: 'Speed by task, 2× R9700, FP8-Attn + DFlash2-FP8 (K=7)',
      head: ['Task', 'T=0 tok/s', 'T=0 accepted', 'T=1 tok/s', 'T=1 accepted'],
      rows: [
        ['Math', '387.6', '5.52', '326.9', '4.88'],
        ['Code', '264.6', '3.61', '252.5', '3.67'],
        ['Agent', '204.9', '2.79', '172.4', '2.48'],
        ['Chat', '183.6', '2.48', '155.9', '2.23'],
        ['Turkish', '171.4', '2.29', '144.9', '2.06'],
        ['Mean', '221.5', '3.34', '192.1', '3.06'],
      ],
    },
    notes: [
      'T=1 rows use top_p=0.95 and top_k=20.',
      'FP16 GDN SSM state is enabled by default (1,216-token hybrid blocks, verified 3/3 on prefix-cache correctness and 50K–208K needle retrieval). Set MAMBA_SSM_DTYPE=float32 to revert to FP32 SSM state.',
      'KV_MEM=15500000000 CHUNK=4096 reserves 14.44 GiB/GPU for KV cache (2,344,287 tokens, 8.94× concurrency at 262K). Leave KV_MEM unset for automatic memory profiling.',
      'vllm/vllm-openai-rocm:v0.36.0 ships native gfx1201 builds of vLLM’s C++/HIP extensions (_C*.so), so no separate nightly extraction is required.',
      'KV_OFFLOAD_GB=64 enables 64 GiB native DDR5 L2 KV cache offloading by default on serve.sh (set KV_OFFLOAD_GB=0 to disable).',
      'Also published: kutup-project/Qwen4-35B-A3B-Quark-MXFP4-FP8Attn-BF16PLE (64.9 GB, exact BF16 PLE for ≥128 GB RAM hosts) and the abliterated OrcaRouter Quark family (Quark-MXFP4, FP8Attn-BF16PLE, FP8Attn-FP8PLE).',
    ],
    sources: ['qwen4/README.md'],
    updated: '2026-12-16',
  },
  {
    slug: 'muse-glimmer-1.5-30b-mxfp4',
    name: 'Muse-Glimmer-1.5-30B MXFP4',
    family: 'Muse',
    checkpoint: 'kutup-project/Muse-Glimmer-1.5-30B-Quark-AWQ-MXFP4',
    drafter: 'kutup-project/Muse-Glimmer-1.5-30B-assistant-MXFP4',
    params: '29.8B dense (52 layers, 3:1 SWA)',
    precision: ['mxfp4', 'mxfp4 dflash2', 'int2 head', 'bf16 vision', 'fp8 kv'],
    modality: 'Multimodal',
    status: 'recommended',
    summary:
      "Kutup's AMD Quark AWQ-MXFP4 quantization of Meta's Muse-Glimmer-1.5-30B (59.6 GB → 21.7 GiB, Apache 2.0) paired with our MXFP4 DFlash-2 K=7 drafter, Radiance's lossless 2-bit Draft/Verify LM head, fused SwiGLU+FP8 quant (RADIANCE_SILU_MUL_QUANT=1), fused sandwich-norm epilogue (RADIANCE_SANDWICH_QUANT=1, 103 sites/step), host-RAM embed_tokens, and FP8 KV cache. Runs 281/281 target + drafter linear layers on native gfx1201 MXFP4 kernels with up to 190.0 tok/s coding decode, 779.3 tok/s 8-way concurrent (97.4 tok/s/stream), 2,905 tok/s cold prefill, and 2.65M pure-VRAM KV tokens on 2× R9700 — plus 65.3–78.9 tok/s (178.9 tok/s 8×) with 159K FP8 KV on a single R9700.",
    servedName: 'Muse-Glimmer-1.5-30B',
    disk: 'about 22 GB for the target + 1.7 GB for the MXFP4 DFlash-2 drafter, plus the container image',
    setup: [
      { title: 'Clone', code: CLONE },
      {
        title: 'Download the checkpoints',
        code: `hf download kutup-project/Muse-Glimmer-1.5-30B-Quark-AWQ-MXFP4 \\
  --local-dir ~/models/Muse-Glimmer-1.5-30B-Quark-AWQ-MXFP4
hf download kutup-project/Muse-Glimmer-1.5-30B-assistant-MXFP4 \\
  --local-dir ~/models/Muse-Glimmer-1.5-30B-assistant-MXFP4`,
        note: 'Apache 2.0 license (not gated). Also published: kutup-project/Muse-Glimmer-1.5-30B-assistant-FP8 (3.0 GB) and kutup-project/Muse-Glimmer-1.5-30B-Quark-MXFP4-FP8Attn (23.0 GB).',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        prefill: { value: '2,905 tok/s', at: '7.3K cold prompt (2.52s, WHT6 AR)' },
        decode: { value: '190.0 tok/s', at: 'one stream, T=0 (DFlash-2 K=7 + sandwich_rms_quant + silu_mul_quant)' },
        kvPool: { value: '2.65M tok', at: '9.75 GB/GPU, FP8 KV (2.53× @ 1M)' },
        kvOffload: { tp: 2, vramTokens: 2_653_671, tokensPerGb: 136_000, defaultRamGb: 0, maxRamGb: 160, contextTokens: 1_048_576 },
        engine: 'vllm/vllm-openai-rocm:v0.36.0 with muse-glimmer/serve.sh',
        context: '1,048,576 tokens (full 1M)',
        concurrency: '8 requests (MAXSEQS)',
        serve: [
          {
            title: 'Docker Run (one command, no repo clone)',
            code: `docker run -d --name kutup-muse \\
  --privileged --ipc=host --network=host --shm-size=16g \\
  --device=/dev/kfd --device=/dev/dri \\
  -v ~/.cache/huggingface:/root/.cache/huggingface \\
  -e ROCR_VISIBLE_DEVICES=0,1 \\
  -e RADIANCE_EMBED_HOST=1 -e RADIANCE_DYNAMIC_WIDTH=1 \\
  ${KUTUP_IMAGE} \\
  vllm serve kutup-project/Muse-Glimmer-1.5-30B-Quark-AWQ-MXFP4 \\
    --served-model-name Muse-Glimmer-1.5-30B \\
    --host 0.0.0.0 --port 8080 \\
    --tensor-parallel-size 2 --gpu-memory-utilization 0.80 \\
    --kv-cache-memory-bytes 9750000000 --kv-cache-dtype fp8 \\
    --max-num-seqs 8 --max-num-batched-tokens 8192 \\
    --enable-prefix-caching --limit-mm-per-prompt '{"image":2,"video":0}' \\
    --reasoning-parser muse_glimmer --enable-auto-tool-choice --tool-call-parser muse_glimmer \\
    --speculative-config '{"method":"dflash","model":"kutup-project/Muse-Glimmer-1.5-30B-assistant-MXFP4","num_speculative_tokens":7,"kv_cache_dtype":"bfloat16","attention_backend":"TRITON_ATTN","draft_sample_method":"greedy"}'`,
            note: 'Pre-baked gfx1201 HIP kernels + overlay — zero compile wait. Add --kv-offloading-backend native --kv-offloading-size 20 for ~8.1M total FP8 KV (+40 GB DDR5 RAM across TP=2).',
          },
          {
            title: 'From repo (2× R9700, full 1M context + DFlash-2 MXFP4 K=7 + FP8 KV)',
            code: './muse-glimmer/serve.sh',
            note: 'Runs 281/281 MXFP4 linears on native radiance_mxfp4_fp8.so, fused sandwich_rms_quant across 103 layer boundaries (RADIANCE_SANDWICH_QUANT=1), fused silu_mul_quant across all 52 SwiGLU MLPs (RADIANCE_SILU_MUL_QUANT=1), 2-bit Draft/Verify LM head (exact top-128 rerank), host-RAM embed_tokens (+1.25 GiB/GPU), FP8 KV cache, and r4d.so 6-bit WHT6 P2P-BAR all-reduce. Pass KV_DTYPE=auto for BF16 KV (1.39M KV).',
          },
        ],
        metrics: [
          { label: 'Coding decode, one stream (T=0, 256 tok)', value: '162.8–190.0 tok/s' },
          { label: '8 concurrent coding streams (total / per stream)', value: '779.3 / 97.4 tok/s' },
          { label: 'Cold prefill (7.3K ctx, WHT6 AR)', value: '2,905 tok/s (2.52s)' },
          { label: 'Short / cached TTFT', value: '0.13s' },
          { label: 'KV pool (pure VRAM FP8 KV @ 9.75 GB/GPU)', value: '2,653,671 tokens (2.53× @ 1M)' },
          { label: 'Long-context NIAH (FP8 KV, pure VRAM)', value: '100K / 300K / 500K / 800K PASS (4/4)' },
          { label: 'VRAM weights per GPU (target + drafter, host embed)', value: '12.1 GiB (281/281 native MXFP4)' },
        ],
        measured:
          'Coding decode (T=0, 256 tok, bit-exact parity), 8-way concurrency (779.3 tok/s, +15.1% over pre-fusion 677.0 tok/s baseline), and 100K/300K/500K/800K needle-in-a-haystack recall (4/4 PASS) with RADIANCE_SANDWICH_QUANT=1 + RADIANCE_SILU_MUL_QUANT=1 on 2× R9700 (TP=2, full 1M context, DFlash-2 MXFP4 K=7 + FP8 KV + RADIANCE_EMBED_HOST=1), 2026-12-23.',
      },
      {
        id: '1x-r9700',
        prefill: { value: '1,678 tok/s', at: '6.3K cold prompt + 32 tok decode (3.73s, NIAH PASS)' },
        decode: { value: '78.9 tok/s', at: 'one stream, T=0 (DFlash-2 K=7 + sandwich_rms_quant + silu_mul_quant)' },
        kvPool: { value: '159.4K tok', at: 'FP8 KV (1.22× @ 128K)' },
        kvOffload: { tp: 1, vramTokens: 159_403, tokensPerGb: 136_000, defaultRamGb: 0, maxRamGb: 128, contextTokens: 131_072 },
        engine: 'vllm/vllm-openai-rocm:v0.36.0 with muse-glimmer/serve.sh',
        context: '131,072 tokens',
        concurrency: '4 requests (MAXSEQS)',
        serve: [
          {
            title: 'Docker Run (1× R9700, 128K ctx, one command)',
            code: `docker run -d --name kutup-muse \\
  --privileged --ipc=host --network=host --shm-size=16g \\
  --device=/dev/kfd --device=/dev/dri \\
  -v ~/.cache/huggingface:/root/.cache/huggingface \\
  -e ROCR_VISIBLE_DEVICES=0 -e HIP_VISIBLE_DEVICES=0 \\
  -e RADIANCE_EMBED_HOST=1 -e RADIANCE_DYNAMIC_WIDTH=1 \\
  ${KUTUP_IMAGE} \\
  vllm serve kutup-project/Muse-Glimmer-1.5-30B-Quark-AWQ-MXFP4 \\
    --served-model-name Muse-Glimmer-1.5-30B \\
    --host 0.0.0.0 --port 8080 \\
    --tensor-parallel-size 1 --gpu-memory-utilization 0.90 \\
    --max-model-len 131072 --max-num-seqs 4 --max-num-batched-tokens 4096 \\
    --kv-cache-dtype fp8 --enable-prefix-caching --limit-mm-per-prompt '{"image":2,"video":0}' \\
    --reasoning-parser muse_glimmer --enable-auto-tool-choice --tool-call-parser muse_glimmer \\
    --speculative-config '{"method":"dflash","model":"kutup-project/Muse-Glimmer-1.5-30B-assistant-MXFP4","num_speculative_tokens":7,"kv_cache_dtype":"bfloat16","attention_backend":"TRITON_ATTN","draft_sample_method":"greedy"}'`,
          },
          {
            title: 'From repo (1× R9700, 128K ctx + DFlash-2 MXFP4 K=7 + FP8 KV)',
            code: 'GPUS=0 ./muse-glimmer/serve.sh',
            note: 'Enables RADIANCE_EMBED_HOST=1, RADIANCE_SILU_MUL_QUANT=1, RADIANCE_SANDWICH_QUANT=1, and FP8 KV automatically on TP=1 so AWQ-MXFP4 + assistant-MXFP4 + 159.4K KV fit on one 32 GB R9700 (65.3–78.9 tok/s vs 16.0 tok/s without specdec). Pass DRAFTER= for 265K+ KV without specdec.',
          },
        ],
        metrics: [
          { label: 'Coding decode, one stream (T=0, sandwich_rms_quant + DFlash-2 K=7)', value: '65.3–78.9 tok/s' },
          { label: '8 concurrent coding streams (total / per stream)', value: '178.9 / 22.4 tok/s' },
          { label: 'Cold prefill (6.3K ctx + 32 tok decode, NIAH PASS)', value: '1,678 tok/s (3.73s)' },
          { label: 'Short / cached TTFT', value: '0.23s' },
          { label: 'KV pool (FP8 KV)', value: '159,403 tokens (1.22× @ 128K)' },
          { label: 'VRAM weights (target + drafter, host embed)', value: '20.9 GiB (281/281 native MXFP4)' },
        ],
        measured:
          'Coding decode (T=0, reasoning_effort=low, +48–79% over pre-fusion 44.0 tok/s), 8-way concurrency (178.9 tok/s, +32%), and 6.3K cold prefill NIAH (PASS) with RADIANCE_SANDWICH_QUANT=1 + RADIANCE_SILU_MUL_QUANT=1 + FP8 KV on 1× R9700 (TP=1, 128K ctx), 2026-12-25.',
      },
    ],
    notes: [
      'Enables --reasoning-parser muse_glimmer and --enable-auto-tool-choice --tool-call-parser muse_glimmer automatically; supports reasoning_effort (low, medium, high, xhigh).',
      'VIDEO=0 (--limit-mm-per-prompt \'{"video":0}\') is set by default on vLLM v0.35.0 to avoid the 76,800-token dummy video profiling spike while keeping full image vision + text enabled.',
      'Only 2 KV heads with 3:1 sliding-window attention (2048 window) gives 1.39M pure-VRAM BF16 KV tokens on 2× R9700 — no CPU KV offloading needed for 1M context.',
    ],
    sources: ['muse-glimmer/README.md'],
    updated: '2026-12-25',
  },
  {
    slug: 'medgemma-27b-it-mxfp4',
    name: 'MedGemma-27B-IT MXFP4',
    family: 'Gemma',
    checkpoint: 'kutup-project/medgemma-27b-it-Quark-AWQ-MXFP4',
    params: '27B dense (Gemma 3)',
    precision: ['mxfp4', 'bf16 vision', 'bf16 kv'],
    modality: 'Multimodal',
    status: 'stable',
    summary:
      "Kutup's AMD Quark AWQ-MXFP4 quantization of Google's MedGemma-27B-IT (52 GB → 17.3 GB) with MLP-only AWQ smoothing for Gemma 3 QK-norm and exact BF16 vision tower. Runs 248/248 linear layers on native gfx1201 MXFP4 kernels — 10× faster than stock vLLM on 2× R9700.",
    servedName: 'medgemma-27b-it',
    disk: 'about 17.3 GB for the checkpoint, plus the container image',
    setup: [
      { title: 'Clone', code: CLONE },
      {
        title: 'Download the checkpoint',
        code: `hf download kutup-project/medgemma-27b-it-Quark-AWQ-MXFP4 \\
  --local-dir ~/models/medgemma-27b-it-Quark-AWQ-MXFP4`,
        note: '17.3 GB total (434 OCP MXFP4 language linears across 62 Gemma 3 layers; SigLIP vision tower, multimodal projector, and lm_head preserved in BF16). Governed by Google’s Health AI Developer Foundations Terms of Use.',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        prefill: { value: '2,944 tok/s', at: '8.2K-token cold prompt (2.78s)' },
        decode: { value: '36.7 tok/s', at: 'one stream, T=0 (no specdec)' },
        kvPool: { value: '233K tok', at: '16.7 GiB/GPU, BF16 KV' },
        engine: 'vllm/vllm-openai-rocm:v0.36.0 with medgemma/serve.sh',
        context: '131,072 tokens',
        concurrency: '8 requests (MAXSEQS)',
        serve: [
          {
            title: 'Docker Run (one command, no repo clone)',
            code: `docker run -d --name kutup-medgemma \\
  --privileged --ipc=host --network=host --shm-size=16g \\
  --device=/dev/kfd --device=/dev/dri \\
  -v ~/.cache/huggingface:/root/.cache/huggingface \\
  -e HF_TOKEN="$HF_TOKEN" -e ROCR_VISIBLE_DEVICES=0,1 \\
  -e RADIANCE_EMBED_HOST=0 -e RADIANCE_DYNAMIC_WIDTH=0 \\
  ${KUTUP_IMAGE} \\
  vllm serve kutup-project/medgemma-27b-it-Quark-AWQ-MXFP4 \\
    --served-model-name medgemma-27b-it \\
    --host 0.0.0.0 --port 8080 \\
    --tensor-parallel-size 2 --gpu-memory-utilization 0.90 \\
    --max-num-seqs 8 --max-num-batched-tokens 8192 \\
    --kv-cache-dtype auto --enable-prefix-caching`,
            note: 'Requires HF_TOKEN with access to Google’s Health AI Developer Foundations Terms of Use.',
          },
          {
            title: 'From repo (2× R9700, 128K context)',
            code: './medgemma/serve.sh',
            note: 'Uses ~/models by default (MODELS=/path to override), native radiance_mxfp4_fp8.so (248/248 linears), and r4d.so P2P-BAR all-reduce.',
          },
        ],
        metrics: [
          { label: 'Generation, one stream (T=0)', value: '36.7 tok/s' },
          { label: '8 concurrent streams (total / per stream)', value: '275.6 / 34.5 tok/s' },
          { label: 'Cold prefill (8.2K ctx)', value: '2,944 tok/s' },
          { label: 'Cached TTFT (8.2K ctx)', value: '0.07s' },
          { label: 'KV pool (BF16 KV)', value: '232,700 tokens' },
          { label: 'Weights per GPU', value: '8.53 GiB' },
        ],
        measured:
          'Clinical reasoning decode, image input (PASS), 8.2K cold/cached prefill, and 8-way concurrency on 2× R9700 (TP=2, BF16 KV cache, full 128K context), 2026-12-08. Stock vLLM eager emulation on 1× R9700: 3.66 tok/s (10× slower).',
      },
      {
        id: '1x-r9700',
        prefill: { value: '2,226 tok/s', at: '8.2K-token cold prompt (3.68s)' },
        decode: { value: '17.4 tok/s', at: 'one stream, T=0 (no specdec)' },
        kvPool: { value: '43.7K tok', at: '9.86 GiB, BF16 KV' },
        engine: 'vllm/vllm-openai-rocm:v0.36.0 with medgemma/serve.sh',
        context: '32,768 tokens',
        concurrency: '4 requests (MAXSEQS)',
        serve: [
          {
            title: 'Start on card 0 (1× R9700, 32K context)',
            code: 'GPUS=0 ./medgemma/serve.sh',
          },
        ],
        metrics: [
          { label: 'Generation, one stream (T=0)', value: '17.4 tok/s' },
          { label: 'Cold prefill (8.2K ctx)', value: '2,226 tok/s' },
          { label: 'Cached TTFT (8.2K ctx)', value: '0.13s' },
          { label: 'Image input TTFT', value: '345 ms (PASS)' },
          { label: 'KV pool (BF16 KV)', value: '43,722 tokens' },
          { label: 'VRAM weights', value: '16.67 GiB' },
        ],
        measured:
          'Clinical reasoning decode (4.75× vs stock vLLM 3.66 tok/s), image input (PASS), and 8.2K cold/cached prefill on 1× R9700 (TP=1, BF16 KV cache), 2026-12-08.',
      },
    ],
    notes: [
      'Uses exact BF16 KV cache (--kv-cache-dtype auto) to preserve clinical accuracy on Gemma 3’s large activation magnitudes.',
      'Dense 27B model without speculative decoding: 8 concurrent streams sustain 34.5 tok/s each (275.6 tok/s aggregate, 95 ms mean TTFT) on 2× R9700.',
      'Not intended for direct clinical diagnosis or patient care without independent clinical validation.',
    ],
    sources: ['medgemma/README.md'],
    updated: '2026-12-08',
  },
  {
    slug: 'deepseek-v4.1-flash-1214-iq1m',
    name: 'DeepSeek-V4.1-Flash-1214 UD-IQ1_M',
    family: 'DeepSeek',
    checkpoint: 'kutup-project/DeepSeek-V4.1-Flash-1214-UD-IQ1_M-Strata',
    drafter: 'kutup-project/DeepSeek-V4.1-Flash-1214-UD-IQ1_M-Strata',
    params: '763B MoE + 196B Engram',
    precision: ['ud-iq1_m', 'iq4_nl engram', 'fp8 kv', 'dspark'],
    modality: 'Text',
    status: 'experimental',
    summary:
      'Official-source DeepSeek-V4.1-Flash-1214 (Unsloth Dynamic UD-IQ1_M + embedded DSpark 5-token drafter) running natively on 2× R9700 + 256 GB DDR5 via kutup-strata HIP with 1M context and zero NVMe runtime I/O.',
    servedName: 'DeepSeek-V4.1-Flash-1214-UD-IQ1_M',
    disk: '242.1 GiB single .basalt pack (0 B/tok NVMe runtime reads once loaded into VRAM + DDR5)',
    setup: [
      { title: 'Clone kutup-inference & kutup-strata', code: `${CLONE}\ngit clone https://github.com/kutup-project/kutup-strata` },
      {
        title: 'Build strata-ds41 for gfx1201 HIP',
        code: `cd kutup-strata
cmake -B build-hip -G Ninja -DSTRATA_USE_HIP=ON -DSTRATA_HIP_ARCHS=gfx1201 -DCMAKE_BUILD_TYPE=Release engine
cmake --build build-hip --target strata-ds41 -j`,
      },
      {
        title: 'Download official-source Kutup pack (242.1 GiB)',
        code: `hf download kutup-project/DeepSeek-V4.1-Flash-1214-UD-IQ1_M-Strata \\
  DeepSeek-V4.1-Flash-1214-UD-IQ1_M-Kutup.basalt \\
  --local-dir ~/models/kutup-ds41-UD-IQ1_M`,
        note: 'Or build directly from official unsloth/DeepSeek-V4.1-Flash-1214-GGUF + deepseek-ai/DeepSeek-V4.1-Flash-1214 using ./quant/build_deepseek41_pack.sh UD-IQ1_M.',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        prefill: { value: '45.9 tok/s', at: '64-token chunked MoE prefill (warm)' },
        decode: { value: '42.8 tok/s', at: 'DSpark d=5, warm learned profile' },
        kvPool: { value: '1,048,576 tok', at: '1M native, sparse FP8/FP4 KV' },
        engine: 'kutup-strata (strata-ds41 gfx1201 HIP) + deepseek-v4.1-flash/serve.sh',
        context: '1,048,576 tokens (native 1M)',
        concurrency: '1 stream (OpenAI + Anthropic APIs)',
        serve: [
          {
            title: 'Start OpenAI + Anthropic server on :8080 (1M context + DSpark)',
            code: './deepseek-v4.1-flash/serve.sh',
            note: 'Loads 177/384 experts/layer on GPU 0, 114/384 + DSpark (64/128) on GPU 1, and remaining experts + full 103 GiB IQ4_NL Engram into DDR5 RAM in ~44s.',
          },
        ],
        metrics: [
          { label: 'Decode, warm learned profile (DSpark d=5)', value: '42.75 tok/s' },
          { label: 'Decode, cold static profile (DSpark d=5)', value: '29.54 tok/s' },
          { label: 'Decode, plain T=1 (no DSpark)', value: '16.25 tok/s' },
          { label: 'Prefill, 64-tok chunked MoE (warm)', value: '45.85 tok/s' },
          { label: 'DSpark acceptance', value: '4.55–5.38 tok/step (71–88%)' },
          { label: 'GPU expert hit rate (warm LFU profile)', value: '88.7%' },
          { label: 'VRAM usage (GPU0 / GPU1)', value: '28.3 GiB / 28.4 GiB (incl. DSpark)' },
          { label: 'DDR5 RAM usage (zero NVMe runtime I/O)', value: '181.5 GiB (77.8 experts + 103.0 Engram + 0.7 embd)' },
          { label: 'Cold startup (POSIX_FADV_DONTNEED)', value: '43.8 s' },
        ],
        measured:
          '2× AMD Radeon AI PRO R9700 (64 GB VRAM) + 256 GB DDR5 + Ryzen 5 9600X (12 threads), 1M native context (--kv fp8), DSpark d=5 (--dspark-experts 64), 2026-12-22.',
        notes: [
          'Requires 256 GB system DDR5 RAM in addition to 2× 32 GB R9700 GPUs so the entire 103 GiB Engram table and cold experts stay 100% RAM-resident with zero NVMe wear.',
          'Dynamic session-adaptive VRAM LFU promotion saves learned hot-expert rankings to ~/.cache/kutup-strata/ds41-user.prof and reloads them on boot.',
        ],
      },
    ],
    notes: [
      'Serves both OpenAI (/v1/chat/completions, /v1/models) and Anthropic (/v1/messages with streaming thinking_delta blocks) on port 8080.',
      'Exact non-greedy DSpark speculative rejection sampling works for both temperature=0 and temperature>0.',
      'For fast daily chat and high-concurrency agentic loops, Muse-Glimmer-1.5-30B MXFP4 (100% VRAM, 124.7 tok/s) remains the recommended default; DeepSeek-V4.1-Flash-1214 is an optional specialist for 763B + Engram depth.',
    ],
    sources: ['deepseek-v4.1-flash/serve.sh', 'deepseek-v4.1-flash/openai_server.py', 'quant/build_deepseek41_pack.sh'],
    updated: '2026-12-23',
  },
  {
    slug: 'muse-glimmer-1.5-30b-unbound-mxfp4',
    name: 'Muse-Glimmer-1.5-30B-Unbound MXFP4',
    family: 'Muse',
    checkpoint: 'kutup-project/Muse-Glimmer-1.5-30B-Unbound-Quark-AWQ-MXFP4',
    drafter: 'kutup-project/Muse-Glimmer-1.5-30B-assistant-MXFP4',
    params: '29.8B dense (52 layers, 3:1 SWA)',
    precision: ['mxfp4', 'awq', 'mxfp4 dflash2', 'fp8 kv'],
    modality: 'Multimodal',
    status: 'recommended',
    uncensored: true,
    summary:
      'Kutup’s AMD Quark AWQ-MXFP4 quantization of Muse-Glimmer-1.5-30B-Unbound by nokeep (zero-LoRA surgical abliteration, Apache-2.0 + NOTICE). Keeps full compatibility with our stock MXFP4 DFlash-2 drafter (4.61–6.40 mean accepted tokens), reaching 221.2 tok/s 1× coding decode and 930.2 tok/s 8× concurrent with 2.65M pure-VRAM FP8 KV on 2× R9700.',
    servedName: 'Muse-Glimmer-1.5-30B',
    disk: 'about 22 GB for the target + 1.7 GB for the MXFP4 DFlash-2 drafter, plus the container image',
    setup: [
      { title: 'Clone', code: CLONE },
      {
        title: 'Download the checkpoints',
        code: `hf download kutup-project/Muse-Glimmer-1.5-30B-Unbound-Quark-AWQ-MXFP4 \\
  --local-dir ~/models/Muse-Glimmer-1.5-30B-Unbound-Quark-AWQ-MXFP4
hf download kutup-project/Muse-Glimmer-1.5-30B-assistant-MXFP4 \\
  --local-dir ~/models/Muse-Glimmer-1.5-30B-assistant-MXFP4`,
        note: 'Apache-2.0 (auto-gated on Hugging Face, upstream NOTICE retained verbatim). Derived from nokeepai/Muse-Glimmer-1.5-30B-Unbound (https://nokeep.ai) and meta-models/Muse-Glimmer-1.5-30B.',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        prefill: { value: '5,434 tok/s', at: '11.1K cold prompt (2.05s)' },
        decode: { value: '221.2 tok/s', at: 'one stream, T=0 (DFlash-2 K=7 + sandwich_rms_quant + silu_mul_quant)' },
        kvPool: { value: '2.65M tok', at: '9.75 GB/GPU, FP8 KV (2.53× @ 1M)' },
        kvOffload: { tp: 2, vramTokens: 2_653_671, tokensPerGb: 136_000, defaultRamGb: 0, maxRamGb: 160, contextTokens: 1_048_576 },
        engine: 'vllm/vllm-openai-rocm:v0.36.0 with muse-glimmer/serve.sh',
        context: '1,048,576 tokens (full 1M)',
        concurrency: '8 requests (MAXSEQS)',
        serve: [
          {
            title: 'Docker Run (one command, no repo clone)',
            code: `docker run -d --name kutup-muse-unbound \\
  --privileged --ipc=host --network=host --shm-size=16g \\
  --device=/dev/kfd --device=/dev/dri \\
  -v ~/.cache/huggingface:/root/.cache/huggingface \\
  -e HF_TOKEN="$HF_TOKEN" -e ROCR_VISIBLE_DEVICES=0,1 \\
  -e RADIANCE_EMBED_HOST=1 -e RADIANCE_DYNAMIC_WIDTH=1 \\
  ${KUTUP_IMAGE} \\
  vllm serve kutup-project/Muse-Glimmer-1.5-30B-Unbound-Quark-AWQ-MXFP4 \\
    --served-model-name Muse-Glimmer-1.5-30B \\
    --host 0.0.0.0 --port 8080 \\
    --tensor-parallel-size 2 --gpu-memory-utilization 0.80 \\
    --kv-cache-memory-bytes 9750000000 --kv-cache-dtype fp8 \\
    --max-num-seqs 8 --max-num-batched-tokens 8192 \\
    --enable-prefix-caching --limit-mm-per-prompt '{"image":2,"video":0}' \\
    --reasoning-parser muse_glimmer --enable-auto-tool-choice --tool-call-parser muse_glimmer \\
    --speculative-config '{"method":"dflash","model":"kutup-project/Muse-Glimmer-1.5-30B-assistant-MXFP4","num_speculative_tokens":7,"kv_cache_dtype":"bfloat16","attention_backend":"TRITON_ATTN","draft_sample_method":"greedy"}'`,
            note: 'Requires HF_TOKEN (auto-gated on Hugging Face). Add --kv-offloading-backend native --kv-offloading-size 20 for ~8.1M total FP8 KV (+40 GB DDR5 RAM).',
          },
          {
            title: 'From repo (2× R9700, full 1M context + DFlash-2 MXFP4 K=7 + FP8 KV)',
            code: 'MODEL=Muse-Glimmer-1.5-30B-Unbound-Quark-AWQ-MXFP4 ./muse-glimmer/serve.sh',
            note: 'Runs the exact same Radiance gfx1201 MXFP4 stack as stock Muse-Glimmer (281/281 native MXFP4 linears, 103 sandwich_rms_quant sites, 52 silu_mul_quant layers, 2-bit Draft/Verify LM head, host-RAM embed_tokens, FP8 KV).',
          },
        ],
        metrics: [
          { label: 'Coding decode, one stream (T=0, 768 tok)', value: '221.2 tok/s' },
          { label: '8 concurrent coding streams (total / per stream)', value: '930.2 / 116.3 tok/s' },
          { label: 'Cold prefill (11.1K ctx)', value: '5,434 tok/s (2.05s)' },
          { label: 'DFlash-2 MXFP4 acceptance (stock drafter)', value: '4.61–6.40 tok/step (51.6–77.1%)' },
          { label: 'KV pool (pure VRAM FP8 KV @ 9.75 GB/GPU)', value: '2,653,671 tokens (2.53× @ 1M)' },
          { label: 'Prefill NIAH (~6K ctx, M >= 513)', value: 'PASS (1.22s)' },
        ],
        measured:
          'Live 2× R9700 (TP=2, full 1M context, DFlash-2 MXFP4 K=7 + RADIANCE_SANDWICH_QUANT=1 + RADIANCE_SILU_MUL_QUANT=1 + FP8 KV) coding decode, 8× concurrency, 11.1K cold prefill, and ~6K NIAH verification, 2026-12-25.',
      },
      {
        id: '1x-r9700',
        prefill: { value: '3,254 tok/s', at: '8.1K cold prompt (2.48s)' },
        decode: { value: '60.4 tok/s', at: 'one stream, T=0 (DFlash-2 K=7 + sandwich_rms_quant + silu_mul_quant)' },
        kvPool: { value: '156.9K tok', at: 'FP8 KV (1.20× @ 128K)' },
        kvOffload: { tp: 1, vramTokens: 156_912, tokensPerGb: 136_000, defaultRamGb: 0, maxRamGb: 128, contextTokens: 131_072 },
        engine: 'vllm/vllm-openai-rocm:v0.36.0 with muse-glimmer/serve.sh',
        context: '131,072 tokens',
        concurrency: '4 requests (MAXSEQS)',
        serve: [
          {
            title: 'Docker Run (1× R9700, 128K ctx, one command)',
            code: `docker run -d --name kutup-muse-unbound \\
  --privileged --ipc=host --network=host --shm-size=16g \\
  --device=/dev/kfd --device=/dev/dri \\
  -v ~/.cache/huggingface:/root/.cache/huggingface \\
  -e HF_TOKEN="$HF_TOKEN" -e ROCR_VISIBLE_DEVICES=0 -e HIP_VISIBLE_DEVICES=0 \\
  -e RADIANCE_EMBED_HOST=1 -e RADIANCE_DYNAMIC_WIDTH=1 \\
  ${KUTUP_IMAGE} \\
  vllm serve kutup-project/Muse-Glimmer-1.5-30B-Unbound-Quark-AWQ-MXFP4 \\
    --served-model-name Muse-Glimmer-1.5-30B \\
    --host 0.0.0.0 --port 8080 \\
    --tensor-parallel-size 1 --gpu-memory-utilization 0.90 \\
    --max-model-len 131072 --max-num-seqs 4 --max-num-batched-tokens 4096 \\
    --kv-cache-dtype fp8 --enable-prefix-caching --limit-mm-per-prompt '{"image":2,"video":0}' \\
    --reasoning-parser muse_glimmer --enable-auto-tool-choice --tool-call-parser muse_glimmer \\
    --speculative-config '{"method":"dflash","model":"kutup-project/Muse-Glimmer-1.5-30B-assistant-MXFP4","num_speculative_tokens":7,"kv_cache_dtype":"bfloat16","attention_backend":"TRITON_ATTN","draft_sample_method":"greedy"}'`,
          },
          {
            title: 'From repo (1× R9700, 128K ctx + DFlash-2 MXFP4 K=7 + FP8 KV)',
            code: 'GPUS=0 MODEL=Muse-Glimmer-1.5-30B-Unbound-Quark-AWQ-MXFP4 ./muse-glimmer/serve.sh',
            note: 'Enables RADIANCE_EMBED_HOST=1, RADIANCE_SILU_MUL_QUANT=1, RADIANCE_SANDWICH_QUANT=1, and FP8 KV automatically on TP=1.',
          },
        ],
        metrics: [
          { label: 'Coding decode, one stream (T=0, 512 tok)', value: '60.4 tok/s' },
          { label: 'Cold prefill (8.1K ctx)', value: '3,254 tok/s (2.48s)' },
          { label: 'KV pool (FP8 KV)', value: '156,912 tokens (1.20× @ 128K)' },
        ],
        measured:
          'Live 1× R9700 (TP=1, 128K ctx, DFlash-2 MXFP4 K=7 + RADIANCE_SANDWICH_QUANT=1 + RADIANCE_SILU_MUL_QUANT=1 + FP8 KV) coding decode and 8.1K cold prefill, 2026-12-25.',
      },
    ],
    notes: [
      'Attribution: "Muse-Glimmer-1.5-30B-Unbound by nokeep" (https://nokeep.ai), derived from meta-models/Muse-Glimmer-1.5-30B (Meta Platforms, Inc.), Apache-2.0 with NOTICE retained.',
      'Zero-LoRA surgical abliteration preserves the hidden-state geometry, so the stock Muse-Glimmer-1.5-30B-assistant-MXFP4 drafter works at full acceptance rate without retraining.',
    ],
    sources: ['muse-glimmer/serve.sh', 'quant/quantize_muse_glimmer.py'],
    updated: '2026-12-25',
  },
  {
    slug: 'qwen4-35b-a3b-abliterated-mxfp4',
    name: 'Qwen4-35B-A3B Abliterated MXFP4',
    family: 'Qwen',
    checkpoint: 'kutup-project/Qwen4-35B-A3B-abliterated-Quark-MXFP4-FP8Attn-BF16PLE',
    drafter: 'kutup-project/Qwen4-35B-A3B-Dflash2-FP8',
    params: '35B MoE (3B active)',
    precision: ['mxfp4', 'fp8 attn', 'bf16/fp8 ple', 'fp8 dflash2'],
    modality: 'Multimodal',
    status: 'stable',
    uncensored: true,
    summary:
      'Kutup’s AMD Quark MXFP4 + FP8-Attention quantization family of the OrcaRouter abliterated Qwen4-35B-A3B. Published in three PLE/attention variants (FP8Attn-BF16PLE, FP8Attn-FP8PLE, and Quark-MXFP4) and served with our DFlash2-FP8 drafter on the native gfx1201 Qwen4 engine.',
    servedName: 'Qwen4-35B-A3B',
    disk: 'about 65 GB (BF16PLE, ≥128 GB RAM) or 39 GB (FP8PLE, ≥32 GB RAM) + 2.8 GB drafter',
    setup: [
      { title: 'Clone', code: CLONE },
      {
        title: 'Download the checkpoints (BF16 PLE for ≥128 GB RAM hosts)',
        code: `hf download kutup-project/Qwen4-35B-A3B-abliterated-Quark-MXFP4-FP8Attn-BF16PLE \\
  --local-dir ~/models/Qwen4-35B-A3B-abliterated-Quark-MXFP4-FP8Attn-BF16PLE
hf download kutup-project/Qwen4-35B-A3B-Dflash2-FP8 \\
  --local-dir ~/models/Qwen4-35B-A3B-Dflash2-FP8`,
        note: 'For 32–64 GB RAM hosts or 1× R9700, substitute kutup-project/Qwen4-35B-A3B-abliterated-Quark-MXFP4-FP8Attn-FP8PLE (39 GB). BF16-attention fallback: kutup-project/Qwen4-35B-A3B-abliterated-Quark-MXFP4.',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        prefill: { value: '11,593 tok/s', at: '14.1K cold prompt (1.22s)' },
        decode: { value: '150.7 tok/s', at: 'one stream, T=0 (DFlash2-FP8 K=7)' },
        kvPool: { value: '1.38M tok', at: 'GPU_UTIL=0.80 (1.32× @ 1M)' },
        kvOffload: { tp: 2, vramTokens: 1_380_798, tokensPerGb: 76_000, defaultRamGb: 0, maxRamGb: 160, contextTokens: 1_048_576 },
        engine: 'vllm/vllm-openai-rocm:v0.36.0 with qwen4/serve.sh',
        context: '1,048,576 tokens (full 1M)',
        concurrency: '8 requests (MAXSEQS)',
        serve: [
          {
            title: 'Docker Run (one command, exact BF16 PLE)',
            code: `docker run -d --name kutup-qwen4-abliterated \\
  --privileged --ipc=host --network=host --shm-size=16g \\
  --device=/dev/kfd --device=/dev/dri \\
  -v ~/.cache/huggingface:/root/.cache/huggingface \\
  -e ROCR_VISIBLE_DEVICES=0,1 \\
  -e RADIANCE_EMBED_HOST=0 -e RADIANCE_DYNAMIC_WIDTH=0 \\
  ${KUTUP_IMAGE} \\
  vllm serve kutup-project/Qwen4-35B-A3B-abliterated-Quark-MXFP4-FP8Attn-BF16PLE \\
    --served-model-name Qwen4-35B-A3B \\
    --host 0.0.0.0 --port 8080 --trust-remote-code \\
    --tensor-parallel-size 2 --gpu-memory-utilization 0.80 \\
    --max-num-seqs 8 --max-num-batched-tokens 8192 \\
    --kv-cache-dtype fp8 --attention-config.indexer_kv_dtype fp8 \\
    --mamba-cache-dtype bfloat16 --mamba-ssm-cache-dtype float16 \\
    --enable-prefix-caching --enable-prompt-tokens-details \\
    --reasoning-parser qwen4 --enable-auto-tool-choice --tool-call-parser qwen4 \\
    --speculative-config '{"method":"dflash","model":"kutup-project/Qwen4-35B-A3B-Dflash2-FP8","num_speculative_tokens":7,"kv_cache_dtype":"bfloat16","attention_backend":"TRITON_ATTN","draft_sample_method":"greedy"}'`,
            note: 'Exact BF16 PLE shards (64.9 GB host RAM). Substitute FP8Attn-FP8PLE in the model ID for 32–64 GB RAM hosts.',
          },
          {
            title: 'From repo (2× R9700, exact BF16 PLE)',
            code: 'MODEL=Qwen4-35B-A3B-abliterated-Quark-MXFP4-FP8Attn-BF16PLE ./qwen4/serve.sh',
            note: 'Exact BF16 PLE shards (64.9 GB host RAM) with ~23.9 GB VRAM and 1.38M–2.34M KV pool (pass KV_MEM=15500000000 for 2.34M KV).',
          },
          {
            title: 'Start (2× R9700, compact FP8 PLE)',
            code: 'MODEL=Qwen4-35B-A3B-abliterated-Quark-MXFP4-FP8Attn-FP8PLE ./qwen4/serve.sh',
          },
        ],
        metrics: [
          { label: 'Coding decode, one stream (T=0, 512 tok)', value: '150.7 tok/s' },
          { label: '8 concurrent coding streams (total / per stream)', value: '249.5 / 31.2 tok/s' },
          { label: 'Cold prefill (14.1K ctx)', value: '11,593 tok/s (1.22s)' },
          { label: 'DFlash2-FP8 acceptance (stock drafter)', value: '3.54 tok/step (36.2%)' },
          { label: 'KV pool (GPU_UTIL=0.80)', value: '1,380,798 tokens (1.32× @ 1M)' },
        ],
        measured:
          'Live 2× R9700 (TP=2, full 1M context, FP8Attn-BF16PLE + DFlash2-FP8 K=7 + FP16 SSM) coding decode, 8× concurrency, and 14.1K cold prefill, 2026-12-25.',
      },
    ],
    notes: [
      'Quantized from OrcaRouter’s abliterated Qwen4-35B-A3B BF16 release using the same AMD Quark MXFP4 + FP8-Attention pipeline as our stock Qwen4 checkpoints.',
      'All three variants (FP8Attn-BF16PLE, FP8Attn-FP8PLE, and Quark-MXFP4) are published on Hugging Face under kutup-project and work with kutup-project/Qwen4-35B-A3B-Dflash2-FP8.',
    ],
    sources: ['qwen4/README.md', 'qwen4/serve.sh'],
    updated: '2026-12-15',
  },
]

export const getRecipe = (slug: string) => recipes.find((r) => r.slug === slug)

/** Recipes in display order: recommended first, then by most recently updated. */
export const sortedRecipes = () => {
  const rank: Record<Status, number> = { recommended: 0, stable: 1, experimental: 2 }
  return [...recipes].sort(
    (a, b) => rank[a.status] - rank[b.status] || b.updated.localeCompare(a.updated),
  )
}
