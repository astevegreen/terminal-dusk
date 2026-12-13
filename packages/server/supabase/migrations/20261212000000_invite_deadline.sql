-- A private game's deadline (docs/architecture.md, Decision 5, "Deadlines"; #1161). The host picks a rule and a
-- length in the lobby; the invite keeps both until someone joins, and the match made from it runs on them.
-- Both columns are null for an invite with no deadline (invites made before this, or by a client that sent none),
-- and the match made from such an invite has no clock, as before. accept_invite needs no change: the server builds
-- the match row, with its clock, from these columns before it calls accept_invite.
alter table public.match_invite
  add column deadline_rule text,
  add column deadline_days integer,
  -- "is not null" is spelled out because a check that comes out null (unknown) counts as passed.
  add constraint match_invite_deadline check (
    (deadline_rule is null and deadline_days is null)
    or (
      deadline_rule is not null and deadline_days is not null
      and deadline_rule in ('lossOnTime', 'graceThenLoss', 'defaultAnswer')
      and deadline_days in (1, 3, 7)
    )
  );
