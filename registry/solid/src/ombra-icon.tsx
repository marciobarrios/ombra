/** @jsxImportSource @solidjs/web */

/** The recipes' stroked icons, from one path. Decorative: the button around it has the name. */
export function OmbraIcon(props: { path: string; class?: string }) {
  return (
    <svg viewBox="0 0 20 20" class={["size-5", props.class]} aria-hidden="true">
      <path
        d={props.path}
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

/**
 * The play mark of a video's tile and thumbnail. The stroke rounds the triangle's corners. Its box
 * sits 1px right of centre: centred exactly, its weight reads to the left, and centring its area
 * pushes the tip too far.
 */
export function OmbraPlayMark(props: { class: string }) {
  return (
    <svg viewBox="0 0 24 24" class={props.class} aria-hidden="true">
      <path
        d="M8 6 L18 12 L8 18 Z"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="3"
        stroke-linejoin="round"
      />
    </svg>
  );
}
