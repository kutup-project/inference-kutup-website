// Site-wide constants. Single source of truth for external URLs and metadata.

export const SITE = {
  name: 'Kutup Inference',
  domain: 'inference.kutup.dev',
  url: 'https://inference.kutup.dev',
  tagline: 'Fast LLM serving on AMD Radeon AI PRO R9700',
  description:
    'A vLLM fork for AMD RDNA4 (gfx1201): native MXFP4 and FP8 kernels, DFlash2 speculative decoding, and a P2P all-reduce, with verified serving recipes for one or two Radeon AI PRO R9700 cards.',
} as const

const REPO = 'https://github.com/kutup-project/kutup-inference'

export const LINKS = {
  github: REPO,
  // A blob link to a file in the repo, e.g. repoFile('SERVING.md').
  repoBlob: `${REPO}/blob/main`,
  issues: `${REPO}/issues`,
  requestRecipe: `${REPO}/issues/new?title=Recipe%20request%3A%20&labels=recipe`,
  huggingface: 'https://huggingface.co/kutup-project',
  aiPlatform: 'https://ai.kutup.dev',
  kutup: 'https://kutup.dev',
  // Upstream projects this fork is built on.
  upstreamFork: 'https://codeberg.org/ggz14/radiance-vllm-mxfp4',
  upstreamRadiance: 'https://codeberg.org/StillDeadcode/vllm-radiance',
  vllm: 'https://github.com/vllm-project/vllm',
  email: 'dev@kutup.dev',
} as const

export const repoFile = (path: string) => `${LINKS.repoBlob}/${path}`
