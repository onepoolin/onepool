-- Seed initial social tasks (idempotent — safe to re-run)
INSERT INTO social_tasks (title, description, url, icon, reward_tickets, display_order, is_active)
VALUES
  ('Follow us on Instagram',   'Follow @OnePool on Instagram for updates and giveaways', 'https://instagram.com/onepool', '📸', 3, 1, true),
  ('Follow us on X (Twitter)', 'Follow @OnePool on X for live draw announcements',        'https://x.com/onepool',        '🐦', 3, 2, true),
  ('Join our Telegram',        'Join the One Pool Telegram community for exclusive tips',  'https://t.me/onepool',         '💬', 5, 3, true),
  ('Subscribe on YouTube',     'Subscribe to our YouTube channel for draw recaps',         'https://youtube.com/@onepool', '▶️', 2, 4, true),
  ('Follow us on Facebook',    'Like and follow One Pool on Facebook',                     'https://facebook.com/onepool', '👍', 2, 5, true)
ON CONFLICT DO NOTHING;
