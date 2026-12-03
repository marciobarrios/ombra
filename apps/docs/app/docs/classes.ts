/**
 * Classes the server code blocks and the client tabs share. They live apart from `code.tsx`,
 * which imports the highlighter, so a client component can import them.
 */
export const codeClassName =
  "code-tokens px-4 py-3.5 font-mono text-[13px] leading-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand";
