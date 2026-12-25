import { KnowledgeBasePage } from "../kb/KnowledgeBasePage";

export function KnowledgeBasePanel() {
  return (
    <section className="section section-kb">
      <div className="settings-shell">
        <div className="settings-scroll">
          <KnowledgeBasePage />
        </div>
      </div>
    </section>
  );
}
