import { Star, PenLine, Eraser } from 'lucide-react';
import { toast } from '../toast';
import { useEffect, useState } from 'react';
import signatures from '../api/signatures';
import Ink from './Ink';

export function useSignatures(enabled) {
  const [options, setOptions] = useState({ samples: [], loading: true });
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    signatures
      .choices()
      .then((samples) => {
        if (live) setOptions({ samples });
      })
      .catch(() => {
        if (live) {
          toast.error('Không tải được mẫu. Bạn vẫn có thể vẽ chữ ký.');
          setOptions({ samples: [], error: true });
        }
      });
    return () => {
      live = false;
    };
  }, [enabled]);
  return options;
}

export function selectedSignature(options, choice) {
  if (choice?.draw || !options.samples.length)
    return choice?.lines?.length ? { strokes: choice.lines } : null;
  return options.samples.find((s) => s.id === choice?.id) || options.samples[0];
}

export default function SignaturePicker({ options, choice = {}, onChange }) {
  const { samples, loading, error } = options;
  const drawing = !samples.length || choice.draw;
  const selected = selectedSignature(options, choice);
  if (loading) return <p>Đang tải chữ ký…</p>;
  return (
    <div className="signature-picker">
      <div className="signature-modes">
        <button
          type="button"
          disabled={!samples.length}
          aria-pressed={!drawing}
          onClick={() => onChange({ ...choice, draw: false, id: samples[0].id })}
        >
          <Star size={17} aria-hidden="true" />
          Chữ ký mặc định
        </button>
        <button type="button" aria-pressed={!!drawing} onClick={() => onChange({ ...choice, draw: true })}>
          <PenLine size={17} aria-hidden="true" />
          Vẽ chữ ký
        </button>
      </div>
      {!error && !samples.length && <small>Chưa có mẫu. Bạn có thể tạo mẫu mặc định trong mục Chữ ký.</small>}
      {drawing ? (
        <>
          <Ink
            lines={choice.lines || []}
            change={(update) => onChange((old) => ({ ...old, draw: true, lines: update(old?.lines || []) }))}
          />
          <button
            type="button"
            onClick={() => onChange({ ...choice, lines: [] })}
            data-icon-only=""
            title="Vẽ lại"
            aria-label="Vẽ lại"
          >
            <Eraser size={17} aria-hidden="true" />
          </button>
        </>
      ) : (
        <>
          <label>
            Mẫu chữ ký
            <select value={selected.id} onChange={(e) => onChange({ ...choice, id: Number(e.target.value) })}>
              {samples.map((s, i) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {i === 0 ? ' · Mặc định' : ''}
                </option>
              ))}
            </select>
          </label>
          <Ink lines={selected.strokes} />
        </>
      )}
    </div>
  );
}
