import type { APIRoute, GetStaticPaths } from 'astro'
import { recipes, type Recipe } from '../../../data/recipes'

export const getStaticPaths: GetStaticPaths = () =>
  recipes.map((recipe) => ({ params: { slug: recipe.slug }, props: { recipe } }))

export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify((props as { recipe: Recipe }).recipe, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
