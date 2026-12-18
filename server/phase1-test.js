/**
 * Phase 1 backend fix verification.
 * Requires: server running (cd server && npm start) with MongoDB reachable.
 * Env overrides: BASE_URL (default http://localhost:5000),
 *   COORD_PASSWORD (fallback COORDINATOR_PASSWORD, default Coordinator@123),
 *   FACULTY_PASSWORD (default Faculty@123),
 *   FACULTY2_PASSWORD (default Faculty2@123),
 *   COORD_EMAIL / FACULTY_EMAIL / FACULTY2_EMAIL (default seeded @institute.edu addresses)
 */
const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';
const COORD_EMAIL = process.env.COORD_EMAIL || 'coordinator@institute.edu';
const FACULTY_EMAIL = process.env.FACULTY_EMAIL || 'faculty@institute.edu';
const FACULTY2_EMAIL = process.env.FACULTY2_EMAIL || 'faculty2@institute.edu';
const COORD_PASSWORD = process.env.COORD_PASSWORD || process.env.COORDINATOR_PASSWORD || 'Coordinator@123';
const FACULTY_PASSWORD = process.env.FACULTY_PASSWORD || 'Faculty@123';
const FACULTY2_PASSWORD = process.env.FACULTY2_PASSWORD || 'Faculty2@123';

const results = [];
function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
}

async function req(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const run = `p1${Date.now().toString(36)}`;

async function registerStudent(name) {
  const email = `${run}.${name.toLowerCase()}@test.edu`;
  const r = await req('POST', '/api/auth/register', {
    body: { name: `${name} ${run}`, email, password: 'Test@1234', branch: 'Computer Science', year: 4 }
  });
  if (r.status !== 201) throw new Error(`register ${name}: ${r.status} ${JSON.stringify(r.data)}`);
  return { id: r.data.user._id, token: r.data.token };
}

async function main() {
  // ---------- setup ----------
  const health = await req('GET', '/api/health');
  if (health.status !== 200) {
    console.error(`Server not reachable at ${BASE_URL}. Start it first: cd server && npm start`);
    process.exit(1);
  }

  const students = {};
  for (const n of ['A', 'B', 'C', 'D', 'E', 'G']) {
    students[n] = await registerStudent(n);
  }

  const coordLogin = await req('POST', '/api/auth/login', { body: { email: COORD_EMAIL, password: COORD_PASSWORD } });
  if (coordLogin.status !== 200) {
    console.error(`Coordinator login failed for ${COORD_EMAIL}. Set COORD_PASSWORD to the seeded password.`);
    process.exit(1);
  }
  const facultyLogin = await req('POST', '/api/auth/login', { body: { email: FACULTY_EMAIL, password: FACULTY_PASSWORD } });
  if (facultyLogin.status !== 200) {
    console.error(`Faculty login failed for ${FACULTY_EMAIL}. Set FACULTY_PASSWORD to the seeded password.`);
    process.exit(1);
  }
  const faculty2Login = await req('POST', '/api/auth/login', { body: { email: FACULTY2_EMAIL, password: FACULTY2_PASSWORD } });
  const haveFaculty2 = faculty2Login.status === 200;

  const coordToken = coordLogin.data.token;
  const coordId = coordLogin.data.user._id;
  const facToken = facultyLogin.data.token;
  const facId = facultyLogin.data.user._id;
  const fac2Token = haveFaculty2 ? faculty2Login.data.token : null;

  // Rubrics out of 100
  const rubG = await req('POST', '/api/rubrics', {
    token: coordToken,
    body: { name: `Guide ${run}`, kind: 'guide', criteria: [{ label: 'Content', maxMarks: 60 }, { label: 'Delivery', maxMarks: 40 }] }
  });
  const rubP = await req('POST', '/api/rubrics', {
    token: coordToken,
    body: { name: `Presentation ${run}`, kind: 'presentation', criteria: [{ label: 'Content', maxMarks: 50 }, { label: 'QA', maxMarks: 50 }] }
  });
  if (rubG.status !== 201 || rubP.status !== 201) {
    console.error('Rubric creation failed; cannot run grading tests.', JSON.stringify(rubG.data), JSON.stringify(rubP.data));
    process.exit(1);
  }

  // ---------- Fix 2: teams ----------
  const t1 = await req('POST', '/api/teams/create', {
    token: students.A.token,
    body: { name: `Rej ${run}`, branch: 'Computer Science', year: 4, memberIds: [students.B.id, students.B.id, coordId] }
  });
  record('T1  create rejects non-student member (400)', t1.status === 400, `got ${t1.status} ${t1.data?.error || ''}`);

  const t2 = await req('POST', '/api/teams/create', {
    token: students.A.token,
    body: { name: `Alpha ${run}`, branch: 'Computer Science', year: 4, title: 'Alpha Project', abstract: 'Alpha abstract', memberIds: [students.B.id, students.B.id] }
  });
  record('T2  create dedupes memberIds (201, 2 members)', t2.status === 201 && t2.data?.members?.length === 2, `got ${t2.status}, members=${t2.data?.members?.length}`);
  const team1 = t2.data;

  const t3 = await req('POST', '/api/teams/create', {
    token: students.C.token,
    body: { name: `Beta ${run}`, branch: 'IT', year: 4, memberIds: [students.B.id] }
  });
  record('T3  create rejects member in active team (400)', t3.status === 400, `got ${t3.status} ${t3.data?.error || ''}`);

  const t4 = await req('POST', '/api/teams/join', { token: students.D.token, body: { joinCode: team1.joinCode } });
  record('T4  join pending team allowed (200, 3 members)', t4.status === 200 && t4.data?.members?.length === 3, `got ${t4.status}, members=${t4.data?.members?.length}`);

  const t5 = await req('POST', '/api/teams/join', { token: students.E.token, body: { joinCode: team1.joinCode } });
  record('T5  join pending team again (200, 4 members)', t5.status === 200 && t5.data?.members?.length === 4, `got ${t5.status}, members=${t5.data?.members?.length}`);

  const t6 = await req('POST', '/api/teams/create', { token: students.C.token, body: { name: `Gamma ${run}`, branch: 'IT', year: 4 } });
  record('T6  create second team (201)', t6.status === 201, `got ${t6.status}`);
  const team2 = t6.data;

  const t7 = await req('POST', '/api/teams/join', { token: students.C.token, body: { joinCode: team1.joinCode } });
  record('T7  join blocked while in active team (400)', t7.status === 400, `got ${t7.status} ${t7.data?.error || ''}`);

  const t8 = await req('PUT', `/api/teams/${team1._id}/approve-reject`, { token: coordToken, body: { action: 'approve' } });
  record('T8  coordinator approves team1 (200)', t8.status === 200, `got ${t8.status}`);

  const t9 = await req('POST', '/api/teams/join', { token: students.G.token, body: { joinCode: team1.joinCode } });
  record('T9  join approved team rejected (400)', t9.status === 400, `got ${t9.status} ${t9.data?.error || ''}`);

  const t10 = await req('PUT', `/api/teams/${team1._id}`, { token: facToken, body: { title: 'Faculty edit' } });
  record('T10 faculty edit team rejected (403)', t10.status === 403, `got ${t10.status}`);

  const t11 = await req('PUT', `/api/teams/${team1._id}`, { token: students.G.token, body: { title: 'Outsider edit' } });
  record('T11 non-member edit rejected (403)', t11.status === 403, `got ${t11.status}`);

  const t12 = await req('PUT', `/api/teams/${team1._id}`, { token: students.A.token, body: { title: 'Late edit' } });
  record('T12 student edit on approved team rejected (403)', t12.status === 403, `got ${t12.status}`);

  const t13a = await req('PUT', `/api/teams/${team2._id}`, { token: students.C.token, body: { projectTitle: 'Alias Title' } });
  record('T13a member edits pending team via projectTitle (200)', t13a.status === 200 && t13a.data?.title === 'Alias Title', `got ${t13a.status}, title=${t13a.data?.title}`);
  const t13b = await req('PUT', `/api/teams/${team2._id}`, { token: students.C.token, body: { title: 'Gamma Title', abstract: 'Gamma abstract' } });
  record('T13b member edits pending team title/abstract (200)', t13b.status === 200 && t13b.data?.title === 'Gamma Title' && t13b.data?.abstract === 'Gamma abstract', `got ${t13b.status}`);

  const t14 = await req('PUT', `/api/teams/${team1._id}`, { token: coordToken, body: { title: 'Coord Title' } });
  record('T14 coordinator edits approved team (200)', t14.status === 200 && t14.data?.title === 'Coord Title', `got ${t14.status}`);

  // ---------- Fix 1: milestones ----------
  const m0 = await req('PUT', `/api/teams/${team1._id}/assign-guide`, { token: coordToken, body: { guideId: facId } });
  record('M0  coordinator assigns guide (200)', m0.status === 200, `got ${m0.status}`);

  const due = new Date(Date.now() + 7 * 864e5).toISOString();
  const mk = (order, title) => ({ teamId: team1._id, title, order, dueDate: due, submissionLink: 'https://example.com/sub' });

  const m1 = await req('POST', '/api/milestones/submit', { token: students.A.token, body: mk(1, 'M1') });
  record('M1  submit milestone on approved team (201)', m1.status === 201, `got ${m1.status}`);
  const m2 = await req('POST', '/api/milestones/submit', { token: students.B.token, body: mk(2, 'M2') });
  record('M2  second milestone (201)', m2.status === 201, `got ${m2.status}`);
  const m3 = await req('POST', '/api/milestones/submit', { token: students.B.token, body: mk(3, 'M3') });
  record('M3  third milestone (201)', m3.status === 201, `got ${m3.status}`);

  const m4 = await req('POST', '/api/milestones/submit', {
    token: students.C.token,
    body: { teamId: team2._id, title: 'Blocked', order: 1, dueDate: due, submissionLink: 'https://example.com/x' }
  });
  record('M4  submit on pending team blocked (400)', m4.status === 400, `got ${m4.status} ${m4.data?.error || ''}`);

  const m5 = await req('PUT', `/api/milestones/${m1.data._id}/status`, { token: students.A.token, body: { status: 'approved' } });
  record('M5  student cannot approve milestone (403)', m5.status === 403, `got ${m5.status}`);

  const m6 = await req('PUT', `/api/milestones/${m1.data._id}/status`, { token: students.A.token, body: { status: 'rejected' } });
  record('M6  student cannot reject milestone (403)', m6.status === 403, `got ${m6.status}`);

  const m7 = await req('PUT', `/api/milestones/${m1.data._id}/status`, { token: students.A.token, body: { status: 'not_started' } });
  record('M7  student limited to in_progress/submitted (403)', m7.status === 403, `got ${m7.status}`);

  if (haveFaculty2) {
    const m8 = await req('PUT', `/api/milestones/${m1.data._id}/status`, { token: fac2Token, body: { status: 'approved' } });
    record('M8  unassigned faculty cannot approve (403)', m8.status === 403, `got ${m8.status}`);
  } else {
    record('M8  unassigned faculty cannot approve (403)', 'SKIP', 'faculty2 login failed');
  }

  const m9 = await req('PUT', `/api/milestones/${m2.data._id}/status`, { token: coordToken, body: { status: 'approved' } });
  record('M9  coordinator approves milestone (200)', m9.status === 200 && m9.data?.status === 'approved', `got ${m9.status}`);

  const m10 = await req('PUT', `/api/milestones/${m3.data._id}/status`, { token: facToken, body: { status: 'rejected' } });
  record('M10 assigned guide rejects milestone (200)', m10.status === 200 && m10.data?.status === 'rejected', `got ${m10.status}`);

  const m11 = await req('PUT', `/api/milestones/${m3.data._id}/status`, { token: students.B.token, body: { status: 'submitted' } });
  record('M11 student resubmits rejected milestone (200)', m11.status === 200 && m11.data?.status === 'submitted', `got ${m11.status}`);

  // ---------- Fix 3: grading ----------
  const g1 = await req('POST', '/api/grading/submit', {
    token: facToken,
    body: {
      milestoneId: m1.data._id,
      kind: 'guide',
      rubricId: rubG.data._id,
      scores: [{ criterion: 'Content', score: 30 }, { criterion: 'Content', score: 30 }, { criterion: 'Delivery', score: 40 }]
    }
  });
  const dupDetected = g1.status === 400 && JSON.stringify(g1.data).toLowerCase().includes('duplicate');
  record('G1  duplicate criteria rejected (400)', dupDetected, `got ${g1.status} ${JSON.stringify(g1.data)}`);

  const g2 = await req('POST', '/api/grading/submit', {
    token: facToken,
    body: {
      milestoneId: m1.data._id,
      kind: 'guide',
      rubricId: rubG.data._id,
      scores: [{ criterion: 'Content', score: 35 }, { criterion: 'Delivery', score: 30 }],
      feedback: 'ok'
    }
  });
  record('G2  valid guide grades accepted (201, total 65)', g2.status === 201 && g2.data?.total === 65, `got ${g2.status}, total=${g2.data?.total}`);

  const g3 = await req('POST', '/api/grading/submit', {
    token: coordToken,
    body: {
      milestoneId: m1.data._id,
      kind: 'presentation',
      rubricId: rubP.data._id,
      scores: [{ criterion: 'Content', score: 40 }, { criterion: 'QA', score: 45 }]
    }
  });
  record('G3  valid presentation grades accepted (201, total 85)', g3.status === 201 && g3.data?.total === 85, `got ${g3.status}, total=${g3.data?.total}`);

  const g4 = await req('GET', `/api/grading/team/${team1._id}`, { token: coordToken });
  const item = Array.isArray(g4.data) ? g4.data.find(i => i.milestone?._id === m1.data._id) : null;
  const expectedFinal = 75; // 65 * 0.5 + 85 * 0.5
  record('G4  final mark = guide*0.5 + presentation*0.5 (75)', item?.finalMark === expectedFinal, `got finalMark=${item?.finalMark}`);

  // ---------- report ----------
  console.log('\n=== Phase 1 Fix Verification ===');
  const w = Math.max(...results.map(r => r.name.length), 4);
  for (const r of results) {
    const tag = r.ok === 'SKIP' ? 'SKIP' : r.ok ? 'PASS' : 'FAIL';
    console.log(`${tag} | ${r.name.padEnd(w)} | ${r.detail}`);
  }
  const fails = results.filter(r => r.ok === false).length;
  const skips = results.filter(r => r.ok === 'SKIP').length;
  console.log(`\n${results.length - fails - skips} passed, ${fails} failed, ${skips} skipped`);
  process.exit(fails > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('Test run error:', err);
  process.exit(1);
});
