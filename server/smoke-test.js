const BASE_URL = process.env.API_URL || 'http://localhost:5000/api';
const COORD_EMAIL = process.env.COORD_EMAIL || 'coordinator@institute.edu';
const COORD_PASSWORD = process.env.COORD_PASSWORD; // pass via env var when running

const results = [];

async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, status: 'PASS', detail: detail || 'OK' });
  } catch (err) {
    results.push({ name, status: 'FAIL', detail: err.message });
  }
}

async function req(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    },
    ...options,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {}
  return { status: res.status, data };
}

(async () => {
  console.log(`\nRunning ProjectHub API smoke tests against ${BASE_URL}\n`);

  // 1. Auth guard check
  await check('Unauthenticated /users/all returns 401', async () => {
    const { status } = await req('/users/all');
    if (status !== 401) throw new Error(`Expected 401, got ${status}`);
    return `HTTP ${status}`;
  });

  // 2. Public student registration (DB write)
  const testEmail = `smoketest_${Date.now()}@student.edu`;
  const testPassword = 'TestPassword123!';
  let studentToken = null;

  await check('Student registration creates user (201/200)', async () => {
    const { status, data } = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Smoke Test Student',
        email: testEmail,
        password: testPassword,
        branch: 'IT',
        year: 4,
      }),
    });
    if (status !== 200 && status !== 201) {
      throw new Error(`Expected 200/201, got ${status}: ${JSON.stringify(data)}`);
    }
    return `Created ${testEmail}`;
  });

  // 3. Student login
  await check('Student login returns JWT token', async () => {
    const { status, data } = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    if (status !== 200 || !data?.token) {
      throw new Error(`Expected 200 + token, got ${status}`);
    }
    studentToken = data.token;
    return 'Token received';
  });

  // 4. Student RBAC check
  await check('Student blocked from /users/all (403)', async () => {
    const { status } = await req('/users/all', { token: studentToken });
    if (status !== 403) throw new Error(`Expected 403, got ${status}`);
    return `HTTP ${status}`;
  });

  // 5. Coordinator checks (only if COORD_PASSWORD is supplied)
  if (COORD_PASSWORD) {
    let coordToken = null;

    await check('Coordinator login returns JWT token', async () => {
      const { status, data } = await req('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: COORD_EMAIL, password: COORD_PASSWORD }),
      });
      if (status !== 200 || !data?.token) {
        throw new Error(`Expected 200 + token, got ${status}`);
      }
      coordToken = data.token;
      return 'Token received';
    });

    await check('Coordinator GET /users/all returns user array', async () => {
      const { status, data } = await req('/users/all', { token: coordToken });
      if (status !== 200 || !Array.isArray(data)) {
        throw new Error(`Expected 200 + array, got ${status}`);
      }
      return `${data.length} users loaded`;
    });

    for (const ep of ['/teams', '/milestones/templates', '/reviews']) {
      await check(`Coordinator GET ${ep} returns 200`, async () => {
        const { status, data } = await req(ep, { token: coordToken });
        if (status !== 200) throw new Error(`Expected 200, got ${status}`);
        return Array.isArray(data) ? `${data.length} records` : 'OK';
      });
    }
  } else {
    results.push({
      name: 'Coordinator endpoint checks',
      status: 'SKIP',
      detail: 'Set COORD_PASSWORD to run',
    });
  }

  console.table(results);

  const failed = results.filter((r) => r.status === 'FAIL');
  if (failed.length > 0) {
    console.error(`\n${failed.length} test(s) failed.\n`);
    process.exit(1);
  }
  console.log('\nAll executed checks passed.\n');
})();