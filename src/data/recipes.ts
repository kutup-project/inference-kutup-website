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

export interface HardwareConfig {
  id: HardwareId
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
  recommended: { label: 'Recommended', hint: 'The default the scripts set up and the most measured path.' },
  stable: { label: 'Stable', hint: 'Tested and documented; not the default.' },
  experimental: { label: 'Experimental', hint: 'Works and is measured, but new: expect changes.' },
}

const CLONE = `git clone https://github.com/kutup-project/kutup-inference
cd kutup-inference`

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
    status: 'recommended',
    summary:
      "AMD's native 4-bit MXFP4 release of Qwen3.8-27B with a DFlash2 FP8 drafter (7 draft tokens). The path everything else is measured against.",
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
          'BetterBench on the 0.9.3 engine, 2026-08-30. The v0.34.0 serve that up.sh starts generates as fast and reads prompts 2-4% slower.',
      },
      {
        id: '1x-r9700',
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
          'vLLM v0.34.0 also runs on one card (ONE_CARD=vnext ./up.sh) and is correct, but decodes slower: 93.5 against 102 tok/s for one stream. Until that gap is found, 0.9.3 is the one-card engine.',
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
        note: 'DaisyRose already ships its MTP head in FP8, so setup only takes it over.',
      },
      {
        title: 'Select the model',
        code: 'cp local.env.example local.env\n# then set MODEL=daisyrose in local.env',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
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
    checkpoint: 'kutup-project/Qwen4-35B-A3B-Quark-MXFP4',
    drafter: 'RadixArk/Qwen4-35B-A3B-Dflash2',
    params: '35B total, 3B active (MoE)',
    precision: ['mxfp4', 'bf16 attention'],
    modality: 'Multimodal',
    status: 'experimental',
    summary:
      "Kutup's MXFP4 quantization of Qwen4-35B-A3B with a DFlash2 drafter (7 draft tokens), on native gfx1201 MoE, HyperConnection and sparse-attention kernels. 2.8× the single-stream speed of the stock vLLM qwen4 image (MTP-3) on the same cards.",
    servedName: 'Qwen4-35B-A3B',
    disk: 'about 62 GiB for the checkpoint, plus the drafter and the image',
    setup: [
      { title: 'Clone', code: CLONE },
      {
        title: 'Download the checkpoint and the drafter',
        code: `hf download kutup-project/Qwen4-35B-A3B-Quark-MXFP4 \\
  --local-dir ~/models/Qwen4-35B-A3B-Quark-MXFP4
hf download RadixArk/Qwen4-35B-A3B-Dflash2 \\
  --local-dir ~/models/Qwen4-35B-A3B-Dflash2`,
        note: 'About 62 GiB: a ~20 GB MXFP4 MoE backbone, a ~40 GB BF16 per-layer n-gram table and a ~4 GB BF16 MTP head. Needs the Hugging Face CLI on the host.',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        engine: 'vllm/vllm-openai-rocm:qwen4 (v0.35.0.dev0) with the qwen4/ overlay',
        context: '262,144 tokens',
        concurrency: '8 requests (MAXSEQS)',
        serve: [
          {
            title: 'Start',
            code: 'MODELS=~/models ./qwen4/serve.sh',
            note: 'Kernels are built once per image into ~/.cache/radiance-qwen4/.',
          },
          { title: 'Native MTP-3 instead of DFlash2', code: 'MODELS=~/models DRAFTER=mtp ./qwen4/serve.sh' },
          { title: 'No speculative decoding', code: 'MODELS=~/models DRAFTER= ./qwen4/serve.sh' },
          { title: 'Build kernels and check the overlay only', code: 'MODELS=~/models PREPARE_ONLY=1 DETACH=0 ./qwen4/serve.sh' },
        ],
        metrics: [
          { label: 'Generation, one stream (T=0)', value: '190.2 tok/s' },
          { label: 'Generation, one stream (T=1)', value: '160.9 tok/s' },
          { label: 'Decode step', value: '~15.7 ms' },
          { label: 'Mean accepted length (T=0)', value: '3.49' },
          { label: 'KV pool', value: '1.27M tokens' },
          { label: 'Stock vLLM qwen4 image, same cards', value: '67.5 tok/s' },
        ],
        measured:
          '18-prompt speculative-decoding comparison, PCIe Gen5 x8, 2026-12-04. Functional tests (tools, vision, JSON schema, reasoning, thinking off) all pass; prefix-cache correctness 3/3 at 11.8K tokens.',
      },
      {
        id: '1x-r9700',
        engine: 'vllm/vllm-openai-rocm:qwen4 (v0.35.0.dev0) with the qwen4/ overlay',
        context: '262,144 tokens',
        serve: [{ title: 'Start on card 0', code: 'MODELS=~/models GPUS=0 ./qwen4/serve.sh' }],
        metrics: [],
        notes: ['The launcher supports one card (TP=1); it has not been benchmarked or validated on one card yet.'],
      },
    ],
    table: {
      caption: 'Speed by task, 2× R9700, DFlash2 K=7',
      head: ['Task', 'T=0 tok/s', 'T=0 accepted', 'T=1 tok/s', 'T=1 accepted'],
      rows: [
        ['Math', '334.6', '5.90', '282.9', '5.06'],
        ['Code', '243.1', '3.96', '213.1', '3.65'],
        ['Agent', '171.4', '2.80', '140.2', '2.40'],
        ['Chat', '155.6', '2.50', '127.1', '2.14'],
        ['Turkish', '144.6', '2.30', '127.0', '2.13'],
        ['Mean', '190.2', '3.49', '160.9', '3.08'],
      ],
    },
    notes: [
      'T=1 rows use top_p=0.95 and top_k=20.',
      'The qwen4 image ships without gfx1201 builds of vLLM’s C++/HIP extensions; the overlay extracts them from vllm/vllm-openai-rocm:nightly once.',
    ],
    sources: ['qwen4/README.md'],
    updated: '2026-12-04',
  },
  {
    slug: 'qwen3.8-27b-paroquant',
    name: 'Qwen3.8-27B ParoQuant',
    family: 'Qwen',
    checkpoint: 'z-lab/Qwen3.8-27B-PARO',
    drafter: 'tcclaviger/Qwen3.8-27B-DFlash2-FP8',
    params: '27B dense',
    precision: ['int4 w4a8', 'int5 w5a8', 'mxfp4 w4a8'],
    modality: 'Multimodal',
    status: 'stable',
    summary:
      'ParoQuant checkpoints (learned rotations + int4, int5 or MXFP4 weights) on hand-written gfx1201 rotation and GEMM kernels. int5 is the high-fidelity option.',
    servedName: 'Qwen3.8',
    setup: [
      { title: 'Clone', code: CLONE },
      { title: 'Set up once (int4)', code: './setup-paroquant.sh' },
      { title: 'Or the int5 checkpoint', code: './setup-paroquant.sh --int5' },
    ],
    hardware: [
      {
        id: '2x-r9700',
        engine: 'Image stilldeadcode/vllm-radiance:0.9.3 with the ParoQuant quantization plugin',
        context: '262,144 tokens',
        concurrency: '8 requests (MAXSEQS)',
        serve: [
          { title: 'Serve int4', code: 'MODE=prod SPEC=7 ./paroquant/run_paroquant.sh' },
          {
            title: 'Serve int5',
            code: 'MODEL_DIR=Qwen3.8-27B-PARO-int5 MODE=prod SPEC=7 ./paroquant/run_paroquant.sh',
            note: 'The launcher reads the bit width and sets the matching activation-quant configuration itself.',
          },
        ],
        metrics: [
          { label: 'Combined decode (int4)', value: '226 tok/s' },
          { label: '8 requests at once (int4)', value: '512 tok/s' },
          { label: 'Decode step (int4)', value: '24.19 ms' },
          { label: 'GSM8K 500q (int4)', value: '97.4-98.0%' },
          { label: 'Top-1 agreement with bf16 (int5)', value: '95.21%' },
          { label: 'KV cache (int5)', value: '760k tokens' },
        ],
        measured: '2× R9700, TP=2, fp8 KV, DFlash2-FP8 drafter with 7 draft tokens.',
      },
    ],
    table: {
      caption: 'Formats against a bf16 reference on the same stack (wikitext)',
      head: ['', 'int4 PARO', 'PARO-MXFP4', 'int5 W5A8'],
      rows: [
        ['Bits per weight', '4.25', '4.25', '5.25'],
        ['KL top-5 / top-256', '0.0195 / 0.0285', '0.0296 / 0.0419', '0.0070 / 0.0100'],
        ['Top-1 agreement', '91.5%', '90.3%', '95.21%'],
        ['GSM8K 500q', '97.4-98.0%', '97.4-97.6%', '97.40%'],
        ['Prefill 2k / 64k tok/s', '3808 / 3349', '4770 / 4273', '3941 / 3436'],
        ['KV cache', '854k', '862k', '760k'],
      ],
    },
    notes: [
      'Pick int5 for fidelity-sensitive work (logprobs, draft acceptance, long agent chains); PARO-MXFP4 for the most prefill speed and KV room.',
      'Shares the image, the drafter and libr4d with the MXFP4 setup. Both want both cards and port 8080, so only one serves at a time.',
    ],
    sources: ['README.md', 'PAROQUANT.md'],
    updated: '2026-11-23',
  },
  {
    slug: 'fp8-checkpoints',
    name: 'FP8 checkpoints (Qwen3.8, Qwen3.6, Gemma 4)',
    family: 'Qwen / Gemma',
    checkpoint: 'Qwen3.8-27B-FP8',
    params: '27B-35B',
    precision: ['fp8'],
    modality: 'Multimodal',
    status: 'stable',
    summary:
      'Plain vllm serve through docker compose for FP8 checkpoints: Qwen3.8-27B (default), Qwen3.6-27B, Qwen3.6-35B-A3B and Gemma-4-31B-it.',
    servedName: 'Qwen3.8',
    setup: [
      { title: 'Clone', code: CLONE },
      {
        title: 'Write .env for this host and fetch the checkpoint',
        code: './docker-compose-setup.sh --download',
        note: 'Detects the render and video group ids, the GPUs to serve on and where checkpoints live. --show prints what it would write and changes nothing.',
      },
    ],
    hardware: [
      {
        id: '2x-r9700',
        engine: 'Image stilldeadcode/vllm-radiance:0.9.3, plain vllm serve',
        context: '200,000 tokens (MAX_MODEL_LEN in .env)',
        serve: [
          { title: 'Start', code: 'docker compose up -d\ndocker compose logs -f' },
          { title: 'Stop', code: 'docker compose down' },
        ],
        metrics: [],
        notes: [
          'Tested on 2× R9700 (TP=2) with fp8, bf16 or auto KV cache.',
          'Per-model settings (35B-A3B needs --max-num-batched-tokens >= 2240; Gemma-4-31B’s template and drafter) are in DOCKERHUB.md.',
        ],
      },
    ],
    notes: ['podman compose takes the same file.', 'Untested: a single GPU, more than two GPUs, other models.'],
    sources: ['README.md', 'DOCKERHUB.md'],
    updated: '2026-11-23',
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

/** In progress, no recipe yet. Shown on the recipes index. */
export const roadmap = [
  {
    name: 'Inkling 2 Mini',
    detail:
      'Thinking Machines’ 26.4B-total / 3.4B-active looped MoE. Runs on one R9700 with MXFP4 experts since 2026-11-21; speed tuning and serving integration are open.',
    source: 'docs/inkling2-port.md',
  },
]
