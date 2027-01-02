'use strict';

// Static review of supabase/migrations (nothing is executed or applied):
// ordering, cross-file dependencies, RLS, SECURITY DEFINER hardening, and that every database
// object the Netlify Functions call is created by some migration.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'supabase/migrations');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql'));
const sorted = [...files].sort();
const sql = Object.fromEntries(sorted.map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8').replace(/--[^\n]*/g, '')]));

// The exact order a fresh Sandbox database needs (documented in DEPLOYMENT_CHECKLIST.md).
const EXPECTED_ORDER = [
  '20261221163022_create_global_subscription_and_photo_credits.sql',
  '20261221163030_fix_photo_credit_table_for_global_auth.sql',
  '20261221163036_require_valid_global_plus_subscription_period.sql',
  '20261223115628_paddle_billing_scaffold.sql',
  '20261223144201_secure_ai_chat_auth_and_rate_limit.sql',
  '20261223150053_add_gla_billing_events_user_id_index.sql',
  '20261223155030_pi_premium_subscriptions.sql',
  '20261223155034_pi_premium_idempotency.sql',
  '20261223155037_photo_studio_free_limits.sql',
  '20261223155041_photo_studio_utc_usage_day.sql',
  '20261223155044_ai_video_jobs.sql',
  '20261223155049_ai_video_credits.sql',
  '20261223155052_ai_video_credit_search_path_hardening.sql',
  '20261223155056_ai_video_submission_unknown_state.sql',
  '20261223155254_fix_pi_photo_studio_usage_table_collision.sql',
  '20261224113011_photo_studio_refund_rejected_provider_requests.sql',
  '20261224114123_align_photo_studio_refund_with_credit_usage.sql',
  '20261227165908_restore_sandbox_auth_profile_and_rls_event_triggers.sql',
  '20261228011059_create_gla_quiz_leaderboard.sql',
  '20261228033342_create_student_lesson_progress.sql',
  '20261228045140_add_modern_ai_course_lessons.sql',
  '20261228055804_add_modern_ai_quizzes.sql',
  '20261230150000_ai_video_account_auth_status.sql',
  '20270102090000_add_python_lesson_progress.sql',
  '20270102090100_add_python_quizzes.sql',
  '20270102090200_add_cybersecurity_lesson_progress.sql',
  '20270102090300_add_cybersecurity_quizzes.sql',
  '20270102090400_add_data_literacy_lesson_progress.sql',
  '20270102090500_add_data_literacy_quizzes.sql',
  '20270102090600_add_python_lesson4_quiz.sql',
  '20270102090700_add_python_lesson4_progress.sql',
  '20270102090800_add_python_lesson5_quiz.sql',
  '20270102090900_add_python_lesson5_progress.sql',
  '20270102091000_add_python_lesson6_quiz.sql',
  '20270102091100_add_python_lesson6_progress.sql',
  '20270102091200_add_free_course_quizzes.sql',
  '20270102091300_add_free_course_progress.sql'
];

const created = (text, kind) => [...text.matchAll(new RegExp('create (?:or replace )?' + kind + ' (?:if not exists )?public\\.([a-z_]+)', 'gi'))].map((m) => m[1]);

test('migration files sort the same way by name and by numeric version, in the documented order', () => {
  assert.deepEqual(sorted, EXPECTED_ORDER);
  const numeric = [...files].sort((a, b) => Number(a.split('_')[0]) - Number(b.split('_')[0]));
  assert.deepEqual(numeric, sorted);
  for (const f of files) assert.match(f, /^\d{12,14}_[a-z0-9_]+\.sql$/, f);
});

test('every public table a migration alters, references or grants on is created in the same or an earlier file', () => {
  const known = new Set();
  for (const f of sorted) {
    const text = sql[f];
    for (const t of created(text, 'table')) known.add(t);
    const used = [
      ...[...text.matchAll(/alter table (?:if exists )?public\.([a-z_]+)/gi)].map((m) => m[1]),
      ...[...text.matchAll(/references public\.([a-z_]+)/gi)].map((m) => m[1]),
      ...[...text.matchAll(/on (?:table )?public\.([a-z_]+)/gi)].map((m) => m[1]),
      ...[...text.matchAll(/public\.([a-z_]+)%rowtype/gi)].map((m) => m[1])
    ];
    for (const t of used) {
      if (/^(?:grant|consume|reserve|finalize|refund|gla_apply|gla_submit_quiz_attempt|gla_update_leaderboard_profile|gla_get_leaderboard|handle_new_student|rls_auto_enable)/.test(t)) continue; // RPCs and trigger functions, checked below
      assert.ok(known.has(t), f + ' uses public.' + t + ' before it is created');
    }
  }
});

test('every table has RLS enabled and no anon/authenticated access; every SECURITY DEFINER function pins search_path and is service_role-only', () => {
  const all = sorted.map((f) => sql[f]).join('\n');
  const tables = new Set(sorted.flatMap((f) => created(sql[f], 'table')));
  for (const t of tables) {
    assert.match(all, new RegExp('alter table public\\.' + t + ' enable row level security', 'i'), t + ' RLS');
    assert.match(all, new RegExp('revoke all on (?:table )?(?:[a-z_.,]*public\\.' + t + ')', 'i'), t + ' revoke');
  }
  for (const f of sorted) {
    for (const block of sql[f].split(/create or replace function/i).slice(1)) {
      const name = /public\.([a-z_]+)/.exec(block)[1];
      const header = block.split(/\$(?:function)?\$/)[0];
      assert.match(header, /security definer/i, f + ' ' + name);
      if (f !== '20261223155049_ai_video_credits.sql') {
        if (name === 'rls_auto_enable') {
          assert.match(header, /set search_path\s+(?:to\s+)?'pg_catalog'/i, f + ' ' + name + ' pins pg_catalog search_path');
        } else {
          assert.match(header, /set search_path\s*(?:=|to)\s*''/i, f + ' ' + name + ' pins an empty search_path');
        }
      }
      for (const role of ['public', 'anon', 'authenticated']) {
        assert.match(sql[f], new RegExp('revoke all on function public\\.' + name + '\\([^)]*\\)\\s*from [^;]*\\b' + role + '\\b', 'i'), f + ' ' + name + ' revoked from ' + role);
      }
      if (!['handle_new_student', 'rls_auto_enable'].includes(name)) {
        assert.match(sql[f], new RegExp('grant execute on function public\\.' + name + '\\([^)]*\\)\\s*to service_role', 'i'), f + ' ' + name);
      }
    }
  }
  // The only functions without an empty search_path are re-created with one by the hardening migration.
  const hardened = created(sql['20261223155052_ai_video_credit_search_path_hardening.sql'], 'function');
  assert.deepEqual(created(sql['20261223155049_ai_video_credits.sql'], 'function').sort(), hardened.sort());
});

test('every table and RPC the Netlify Functions call exists after the full migration chain', () => {
  const all = sorted.map((f) => sql[f]).join('\n');
  const tables = new Set(sorted.flatMap((f) => created(sql[f], 'table')));
  const functions = new Set(sorted.flatMap((f) => created(sql[f], 'function')));
  const fnDir = path.join(root, 'netlify/functions');
  const source = [...fs.readdirSync(fnDir), ...fs.readdirSync(path.join(fnDir, '_shared')).map((f) => '_shared/' + f)]
    .filter((f) => /\.m?js$/.test(f)).map((f) => fs.readFileSync(path.join(fnDir, f), 'utf8')).join('\n');
  const rpcs = new Set([...source.matchAll(/rpc\/([a-z_]+)/g), ...source.matchAll(/supabaseRpc\([^,]+,\s*'([a-z_]+)'/g)].map((m) => m[1]));
  const usedTables = new Set([
    ...[...source.matchAll(/rest\/v1\/([a-z_]+)/g)].map((m) => m[1]).filter((t) => t !== 'rpc'),
    ...[...source.matchAll(/supabaseInsert\([^,]+,\s*'([a-z_]+)'/g)].map((m) => m[1]),
    ...[...source.matchAll(/'((?:gla|pi|ai)_[a-z_]+)\?select=/g)].map((m) => m[1])
  ]);
  assert.ok(rpcs.size >= 5 && usedTables.size >= 4, 'the scan found the database calls');
  for (const name of rpcs) assert.ok(functions.has(name), 'missing RPC ' + name);
  for (const name of usedTables) assert.ok(tables.has(name), 'missing table ' + name);
  // The final Photo Studio credit function uses the account-based table, not the legacy Pi one.
  const last = sql['20261221163036_require_valid_global_plus_subscription_period.sql'];
  assert.match(last, /public\.gla_photo_studio_daily_usage/);
  assert.match(all, /drop constraint if exists ai_video_jobs_status_check/);
  assert.match(all, /create table if not exists public\.pi_photo_studio_daily_usage/i);
  assert.match(sql['20261223155254_fix_pi_photo_studio_usage_table_collision.sql'], /insert into public\.pi_photo_studio_daily_usage/i);
  assert.match(sql['20261224114123_align_photo_studio_refund_with_credit_usage.sql'], /update public\.gla_photo_studio_daily_usage/i);
  assert.doesNotMatch(sql['20261224114123_align_photo_studio_refund_with_credit_usage.sql'], /update public\.photo_studio_daily_usage\b/i);
});

test('the browser-only student_profiles table is provided by a Sandbox bootstrap file, never by a migration', () => {
  const auth = fs.readFileSync(path.join(root, 'auth.js'), 'utf8');
  assert.match(auth, /from\("student_profiles"\)/, 'auth.js still uses student_profiles');
  for (const f of sorted) assert.doesNotMatch(sql[f], /create\s+table(?:\s+if\s+not\s+exists)?\s+public\.student_profiles/i, f);
  const bootstrap = fs.readFileSync(path.join(root, 'supabase/sandbox-bootstrap/0001_student_profiles.sql'), 'utf8');
  assert.match(bootstrap, /create table if not exists public\.student_profiles/);
  assert.match(bootstrap, /enable row level security/);
  assert.match(bootstrap, /revoke all on table public\.student_profiles from public, anon, authenticated/);
  for (const action of ['select', 'insert', 'update']) {
    assert.match(bootstrap, new RegExp('for ' + action + ' to authenticated\\s+(?:using|with check) \\(\\(select auth\\.uid\\(\\)\\) = id\\)'), action);
  }
  assert.doesNotMatch(bootstrap, /\bto anon\b|for delete to authenticated/);
});
