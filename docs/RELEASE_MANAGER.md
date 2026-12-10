# Release manager: the one session that moves work onto staging and production

Why: many sessions build in parallel, each on its own branch. Work was lost twice on 2026-12-10 because a fix sat on a
session branch and never reached staging or main. One owner of staging, with this checklist, stops that.

## Who may do what
- **Every other session:** commits to its own branch, pushes that branch, and says "ready for staging". It does not push staging.
- **The release manager session:** the only one that pushes `staging`. Production still needs the owner's "go live" and runs after
  midnight Malaysia time with nobody live (see CLAUDE.md "Production releases").
- Nobody force-pushes `staging` or `main`. Ever.

## Checklist (run top to bottom, report each step in plain words)
1. `git fetch origin`. Read `docs/ARCHITECTURE.md`-style rules in `CLAUDE.md` only when a conflict needs them.
2. List branches with commits staging does not have:
   `for b in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin | grep -v 'HEAD\|origin/main$\|origin/staging$\|dependabot'); do n=$(git log --oneline origin/staging..$b | wc -l); [ $n -gt 0 ] && echo "$n $b"; done`
3. **Judge each by CONTENT, not by commit id.** Production merges are squashes: the same change has a new id, so a branch can look
   unmerged and be shipped. `git diff origin/staging $b -- <file>` for the files it touched.
4. Ask the owner, once, for the ones that are real and unshipped. Never merge ad-video branches (`ccr-*` with `final/`), parked
   work, or anything the owner has not asked for.
5. For each approved branch: `git merge --no-ff origin/<branch>` into the manager's branch. Conflicts: keep both sides; renumber
   clashing `IDEA-` ids. Check JSON files parse and run the lint / tests that work offline.
6. `git fetch origin staging; git log --oneline HEAD..origin/staging` must be empty, then `git push origin HEAD:staging`.
   Rejected = staging moved: fetch, merge, push again. Never `--force`.
7. Verify `git branch -r --contains <commit>` shows `origin/staging` for every commit you meant to ship.
8. Tell the owner: what is on staging now, what is NOT, which branches are safe to delete (never delete without asking).
9. Production: only on the owner's word. Squash PR from a temp branch, check Vercel READY, queue migrations for the same slot.

## Stop and ask when
A migration is involved, a branch touches auth / RLS / money, two branches conflict in code (not just notes), or staging contains
commits you do not recognise.
