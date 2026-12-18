-- The public demo cafe the landing page QR opens (table CK07). Guests may confirm their own codes here.
-- Safe to run more than once.
insert into venues (id, name, area, prefix, tables, games_off, earning, daily_treat_cap, demo)
values ('copper-kettle', 'Copper Kettle Cafe', 'Demo cafe', 'CK', 12, '{}',
  '{"checkIn":20,"finish":5,"personalBest":15,"win":10,"playCapPerVisit":60}', 40, true)
on conflict (id) do nothing;

insert into rewards (venue_id, id, name, note, cost, tone, active, sort) values
  ('copper-kettle', 'cookie', 'Choco chip cookie', 'Fresh from the counter', 120, 'yellow', true, 0),
  ('copper-kettle', 'chai', 'Cutting chai', 'Any time, any table', 180, 'coral', true, 1),
  ('copper-kettle', 'fries', 'Peri peri fries', 'A side on the house', 260, 'yellow', true, 2),
  ('copper-kettle', 'cold-coffee', 'Cold coffee', 'Regular size', 340, 'blue', true, 3),
  ('copper-kettle', 'brownie', 'Brownie with ice cream', 'The big one', 480, 'coral', true, 4)
on conflict (venue_id, id) do nothing;
