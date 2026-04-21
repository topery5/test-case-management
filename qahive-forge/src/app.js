import { router } from '@forge/bridge';

var BASE = process.env.APP_BASE_URL;
var PID = '5e8412b9-9155-47ff-8d6a-4f90dcfeaadf';
var SECRET = '7fb47a50e2cb41003198e9078302f38bdddcb4961d058a3f';
var HDR = { 'ngrok-skip-browser-warning': '1' };

function makeUrl(page) {
  return BASE + '/jira/embed-app?page=' + page + '&projectId=' + PID;
}

window.openPage = function(page) {
  router.open(makeUrl(page));
};

document.querySelectorAll('[data-page]').forEach(function(btn) {
  btn.addEventListener('click', function() {
    window.openPage(btn.getAttribute('data-page'));
  });
});

fetch(BASE + '/api/auth/embed-token?secret=' + SECRET, { headers: HDR })
  .then(function(r) { return r.json(); })
  .then(function(d) {
    var authHdr = Object.assign({}, HDR, { 'Authorization': 'Bearer ' + d.token });
    return fetch(BASE + '/api/projects/' + PID + '/dashboard', { headers: authHdr })
      .then(function(r) { return r.json(); });
  })
  .then(function(data) {
    var tc = data.testCases || {};
    var ex = data.executions || {};
    var passRate = ex.passRate != null ? ex.passRate + '%' : 'N/A';
    var tested = (ex.testedRunCases || 0) + '/' + (ex.totalRunCases || 0);

    document.getElementById('stats').innerHTML =
      '<div class="stat-card"><div class="stat-label">Test Cases</div><div class="stat-value blue">' + (tc.total || 0) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">Executions</div><div class="stat-value purple">' + (ex.total || 0) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">Pass Rate</div><div class="stat-value green">' + passRate + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">Coverage</div><div class="stat-value orange">' + tested + '</div></div>';

    var recent = data.recentExecutions || [];
    if (recent.length > 0) {
      document.getElementById('recent').hidden = false;
      var html = '';
      recent.forEach(function(r) {
        var total = parseInt(r.total) || 0;
        var passed = parseInt(r.passed) || 0;
        var failed = parseInt(r.failed) || 0;
        var pct = total > 0 ? Math.round(passed / total * 100) : 0;
        var cls = failed > 0 ? 'red' : (pct === 100 ? 'green' : 'orange');
        html += '<div class="exec-row"><div class="exec-info"><div class="exec-name">' + r.name + '</div>' +
          '<div class="exec-meta">Passed: ' + passed + ' / ' + total +
          (failed > 0 ? ' · Failed: ' + failed : '') + '</div></div>' +
          '<div class="exec-bar"><div class="exec-bar-fill ' + cls + '" data-width="' + pct + '"></div></div>' +
          '<div class="exec-pct ' + cls + '">' + pct + '%</div></div>';
      });
      document.getElementById('recent-list').innerHTML = html;
      document.querySelectorAll('.exec-bar-fill').forEach(function(el) {
        el.style.width = el.getAttribute('data-width') + '%';
      });
    }
  })
  .catch(function(e) {
    document.getElementById('stats').innerHTML =
      '<div class="stat-card"><div class="stat-label red">Error: ' + e.message + '</div></div>';
  });
