import { usePdf } from '../state/pdfContextValue';

export default function Tabs() {
  const { docs, activeId, setActive, closeDoc } = usePdf();
  if (docs.length === 0) return null;
  return (
    <div className="tabs">
      {docs.map((d) => (
        <div
          key={d.id}
          className={`tab ${d.id === activeId ? 'active' : ''}`}
          onClick={() => setActive(d.id)}
          title={d.name}
        >
          <span className="tab-name">{d.name}</span>
          <button
            className="tab-close"
            onClick={(e) => {
              e.stopPropagation();
              closeDoc(d.id);
            }}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
