import type { APIRoute } from 'astro'
import { recipes, HARDWARE, STATUS } from '../../data/recipes'

// All recipes as JSON, for scripts and other sites. Built at deploy time.
export const GET: APIRoute = () =>
  new Response(JSON.stringify({ hardware: HARDWARE, status: STATUS, recipes }, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
