/** Whose move it is on an open pull request, worked out from GitHub activity. */

export interface PrActivity {
  authorLogin: string;
  openedAt: string;
  lastCommitAt: string | null;
  changesRequested: boolean;
  approved: boolean;
  /** Comments and reviews by people, in any order. */
  replies: Array<{ login: string; at: string }>;
}

export interface PrTurn {
  who: "you" | "maintainers";
  text: string;
  since: string;
}

const latest = (dates: string[]) => dates.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a));

export function prTurn(pr: PrActivity): PrTurn {
  const isAuthor = (login: string) => login.toLowerCase() === pr.authorLogin.toLowerCase();
  const mine = latest([pr.openedAt, ...(pr.lastCommitAt ? [pr.lastCommitAt] : []), ...pr.replies.filter((r) => isAuthor(r.login)).map((r) => r.at)]);
  const others = pr.replies.filter((r) => !isAuthor(r.login));
  const last = others.length > 0 ? others.reduce((a, b) => (Date.parse(b.at) > Date.parse(a.at) ? b : a)) : null;
  const answered = last !== null && Date.parse(last.at) > Date.parse(mine);

  if (pr.approved) return { who: "maintainers", text: "Approved, waiting to be merged", since: last?.at ?? mine };
  if (answered) {
    return { who: "you", text: pr.changesRequested ? `Waiting on you: ${last.login} asked for changes` : `Waiting on you: ${last.login} replied`, since: last.at };
  }
  return { who: "maintainers", text: last ? "Waiting on maintainers" : "Waiting for a first reply", since: mine };
}
