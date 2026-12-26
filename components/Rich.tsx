import type { Doc } from "@/lib/types";
import { imageInfo, parseVideo, safeUrl } from "@/lib/format";

// Article bodies are stored as structured data and turned into elements here.
// Stored text is never treated as HTML, so a pasted script cannot run.
function Text({ n }: { n: Doc }) {
  let el: React.ReactNode = n.text ?? "";
  for (const m of n.marks ?? []) {
    if (m.type === "bold") el = <strong>{el}</strong>;
    else if (m.type === "italic") el = <em>{el}</em>;
    else if (m.type === "underline") el = <u>{el}</u>;
    else if (m.type === "strike") el = <s>{el}</s>;
    else if (m.type === "code") el = <code>{el}</code>;
    else if (m.type === "link") {
      const href = safeUrl(m.attrs?.href);
      if (href) el = /^https?:/.test(href) ? <a href={href} rel="noopener" target="_blank">{el}</a> : <a href={href}>{el}</a>;
    }
  }
  return <>{el}</>;
}
const kids = (n: Doc, top = 1) => (n.content ?? []).map((c, i) => <Node key={i} n={c} top={top} />);
const span = (v: unknown) => (Number(v) > 1 ? Math.min(Number(v), 20) : undefined);

function Node({ n, top }: { n: Doc; top: number }): React.ReactNode {
  switch (n.type) {
    case "text": return <Text n={n} />;
    case "paragraph": return n.content?.length ? <p>{kids(n)}</p> : null;
    case "heading": { const H = (["h2", "h3", "h4"] as const)[Math.min(2, Math.max(0, (Number(n.attrs?.level) || 1) - top))]; return <H>{kids(n)}</H>; }
    case "bulletList": return <ul>{kids(n)}</ul>;
    case "orderedList": return <ol start={span(n.attrs?.start)}>{kids(n)}</ol>;
    case "listItem": return <li>{kids(n)}</li>;
    case "blockquote": return <blockquote>{kids(n)}</blockquote>;
    case "horizontalRule": return <hr />;
    case "hardBreak": return <br />;
    case "codeBlock": return <pre><code>{kids(n)}</code></pre>;
    case "figure": {
      const src = safeUrl(n.attrs?.src); if (!src) return null;
      const i = imageInfo(src);
      return <figure><img src={src} alt={n.attrs?.alt ?? ""} srcSet={i.srcSet} width={i.width} height={i.height} sizes="(min-width: 800px) 720px, 100vw" loading="lazy" decoding="async" />{n.attrs?.caption ? <figcaption>{n.attrs.caption}</figcaption> : null}</figure>;
    }
    case "video": {
      const v = parseVideo(String(n.attrs?.src ?? "")); if (!v) return null;
      return <div className="video"><iframe loading="lazy" title="Video" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" src={v.provider === "youtube" ? `https://www.youtube-nocookie.com/embed/${v.id}` : `https://player.vimeo.com/video/${v.id}`} /></div>;
    }
    case "table": return <div className="table"><table><tbody>{kids(n)}</tbody></table></div>;
    case "tableRow": return <tr>{kids(n)}</tr>;
    case "tableHeader": return <th colSpan={span(n.attrs?.colspan)} rowSpan={span(n.attrs?.rowspan)}>{kids(n)}</th>;
    case "tableCell": return <td colSpan={span(n.attrs?.colspan)} rowSpan={span(n.attrs?.rowspan)}>{kids(n)}</td>;
    default: return n.content ? <>{kids(n)}</> : null;
  }
}
/** The largest heading used in the text becomes h2, so the page always has a correct outline under its h1. */
export function Rich({ doc }: { doc: Doc | null }) {
  const levels = (doc?.content ?? []).filter((n) => n.type === "heading").map((n) => Number(n.attrs?.level) || 1);
  return <div className="prose">{doc ? kids(doc, levels.length ? Math.min(...levels) : 1) : null}</div>;
}
