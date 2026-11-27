type LearningResourceCardProps = {
  resource: { title: string; url: string; reason?: string };
};

export function LearningResourceCard({ resource }: LearningResourceCardProps) {
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noreferrer"
      className="block rounded-[1.1rem] border border-[rgba(65,105,67,0.14)] bg-[var(--color-surface-light)] px-4 py-4 transition hover:border-[rgba(65,105,67,0.28)] hover:bg-[rgba(176,236,112,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
    >
      {resource.reason ? (
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-primary)]">For: {resource.reason}</p>
      ) : null}
      <p className="text-sm font-medium text-[var(--color-text-primary)]">{resource.title}</p>
      <p className="mt-1 break-all text-sm text-[var(--color-text-secondary)]">{resource.url.replace(/^https:\/\//, "")}</p>
    </a>
  );
}
