import { useEffect, useState } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import contracts from '../api/contracts';
import { errorMessage } from '../api/http';
import { toast } from '../toast';
import Editor from '../components/Editor';

export default function OwnedContract() {
  const { id } = useParams();
  const [row, setRow] = useState(null),
    [busy, wait] = useState(false),
    [failed, fail] = useState(false),
    [retry, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    setRow(null);
    fail(false);
    contracts
      .get(id)
      .then((data) => {
        if (live) setRow(data);
      })
      .catch((e) => {
        if (live) {
          fail(true);
          toast.error(errorMessage(e));
        }
      });
    return () => {
      live = false;
    };
  }, [id, retry]);
  async function run(task, message) {
    if (busy) return;
    wait(true);
    try {
      await task();
      if (message) {
        toast.success(message);
        refresh((n) => n + 1);
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      wait(false);
    }
  }
  const loaded = row && String(row.id) === id;
  if (loaded && row.status === 'draft') return <Navigate replace to={'/contracts/' + id + '/edit'} />;
  if (loaded && row.shared) return <Navigate replace to={'/sign/' + id} />;
  return (
    <section className="owned-contract">
      <Link to="/contracts">
        <ArrowLeft size={17} />
        Hợp đồng của tôi
      </Link>
      {failed ? (
        <button onClick={() => refresh((n) => n + 1)}>
          <RefreshCw size={17} />
          Thử lại
        </button>
      ) : loaded ? (
        <Editor key={id} kind="contracts" row={{ ...row, view: true }} busy={busy} run={run} />
      ) : (
        <p>Đang tải hợp đồng…</p>
      )}
    </section>
  );
}
