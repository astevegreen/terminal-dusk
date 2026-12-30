// supabase/config.toml read as text by Vitest's `?raw` import.
declare module "*.toml?raw" {
  const text: string;
  export default text;
}
