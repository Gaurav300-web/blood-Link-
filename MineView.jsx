import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { EmptyState, Icon, Loaded, PageHead, useLoad } from '../ui.jsx';
import RequestCard from './RequestCard.jsx';

export default function MineView() {
  const load = useLoad(() => api('/requests/mine'), []);
  return (
    <div className="stack-lg">
      <PageHead title="My requests" sub="Track who has offered to help.">
        <Link className="btn" to="/new"><Icon name="plus" />New request</Link>
      </PageHead>
      <Loaded load={load}>{({ requests }) => requests.length
        ? <div className="stack">{requests.map((r) => <RequestCard key={r._id} r={r} onChange={load.reload} />)}</div>
        : <EmptyState icon="heart" title="You have not asked for blood" text="If someone you know needs blood, post a request and we will alert donors.">
            <Link className="btn" to="/new">Ask for blood</Link>
          </EmptyState>}</Loaded>
    </div>
  );
}
