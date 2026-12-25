import { Fragment } from "react";
import { parseInlineMarkdown, parseMarkdownBlocks } from "./markdownBlocks";

function InlineText({ text }: { text: string }) {
  const spans = parseInlineMarkdown(text);
  return (
    <>
      {spans.map((span, idx) => {
        if (span.type === "strong") return <strong key={idx}>{span.text}</strong>;
        if (span.type === "em") return <em key={idx}>{span.text}</em>;
        if (span.type === "code") {
          return (
            <code key={idx} className="md-inline-code">
              {span.text}
            </code>
          );
        }
        return <Fragment key={idx}>{span.text}</Fragment>;
      })}
    </>
  );
}

export function MarkdownAnswer({ text }: { text: string }) {
  const blocks = parseMarkdownBlocks(text);
  if (blocks.length === 0) {
    return <p className="a-text">{text}</p>;
  }

  return (
    <div className="a-text md-answer">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          return (
            <p key={idx} className={`md-h md-h-${block.level}`}>
              <InlineText text={block.text} />
            </p>
          );
        }
        if (block.type === "paragraph") {
          return (
            <p key={idx} className="md-p">
              {block.lines.map((line, li) => (
                <Fragment key={li}>
                  {li > 0 && <br />}
                  <InlineText text={line} />
                </Fragment>
              ))}
            </p>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={idx} className="md-list">
              {block.items.map((item, ii) => (
                <li key={ii}>
                  <InlineText text={item} />
                </li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={idx} className="md-list">
              {block.items.map((item, ii) => (
                <li key={ii}>
                  <InlineText text={item} />
                </li>
              ))}
            </ol>
          );
        }
        if (block.type === "code") {
          return (
            <pre key={idx} className="md-pre">
              <code className={block.lang ? `language-${block.lang}` : undefined}>
                {block.code}
              </code>
            </pre>
          );
        }
        return (
          <div key={idx} className="md-table-wrap">
            <table className="md-table">
              <thead>
                <tr>
                  {block.headers.map((h, hi) => (
                    <th key={hi}>
                      <InlineText text={h} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci}>
                        <InlineText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
