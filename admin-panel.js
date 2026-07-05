/* ============================================
   PLAYZO ADMIN PANEL
   ============================================ */

document.addEventListener("DOMContentLoaded", () => {
  if (!requireAdmin()) return;

  const session = getAdminSession();
  document.getElementById("adminNameDisplay").textContent = session.name || session.email;
  document.getElementById("adminRoleBadge").textContent = session.role === "super" ? "Super Admin" : "Admin";

  if (isSuperAdmin()) {
    document.getElementById("adminsTab").style.display = "";
  }

  document.getElementById("adminLogoutBtn").addEventListener("click", () => {
    adminLogout();
    window.location.href = "index.html";
  });

  document.querySelectorAll(".admin-tab").forEach(tab => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });

  document.getElementById("refreshUsersBtn").addEventListener("click", renderUsers);
  document.getElementById("userSearch").addEventListener("input", renderUsers);
  document.getElementById("refreshReferralsBtn").addEventListener("click", renderReferrals);
  document.getElementById("referralSearch").addEventListener("input", renderReferrals);
  document.getElementById("refreshPackagesBtn").addEventListener("click", renderPackageApprovals);
  document.getElementById("packagePayFilter").addEventListener("change", renderPackageApprovals);
  document.getElementById("refreshWithdrawBtn").addEventListener("click", renderWithdrawals);
  document.getElementById("withdrawFilter").addEventListener("change", renderWithdrawals);
  document.getElementById("addMoneyBtn").addEventListener("click", onAddMoney);
  document.getElementById("addAdminBtn").addEventListener("click", onAddAdmin);
  document.getElementById("closeUserModal").addEventListener("click", () => {
    document.getElementById("userDetailModal").classList.remove("show");
  });

  renderStats();
  renderUsers();
  renderReferrals();
  renderPackageApprovals();
  renderWithdrawals();
  populateEmailList();
  if (isSuperAdmin()) renderAdmins();
});

function switchTab(id) {
  document.querySelectorAll(".admin-tab").forEach(t => t.classList.toggle("active", t.dataset.tab === id));
  document.querySelectorAll(".admin-section").forEach(s => s.classList.toggle("active", s.id === "tab-" + id));
}

function renderStats() {
  const s = getUserStats();
  document.getElementById("adminStats").innerHTML = `
    <div class="stat-card"><div class="stat-n">${s.totalUsers}</div><div class="stat-l">Users</div></div>
    <div class="stat-card"><div class="stat-n">PKR ${s.totalMainBalance.toLocaleString()}</div><div class="stat-l">Main Wallets</div></div>
    <div class="stat-card"><div class="stat-n">PKR ${s.totalDailyBalance.toLocaleString()}</div><div class="stat-l">Daily-Game</div></div>
    <div class="stat-card warn"><div class="stat-n">${s.pendingWithdrawals}</div><div class="stat-l">Pending Withdrawals</div></div>
    <div class="stat-card warn"><div class="stat-n">${s.pendingPackages}</div><div class="stat-l">Package Approvals</div></div>
  `;
}

function renderUsers() {
  const q = document.getElementById("userSearch").value.toLowerCase().trim();
  const users = getPlayzoUsers().filter(u => {
    if (u.isSystem) return false;
    if (!q) return true;
    return (u.name || "").toLowerCase().includes(q)
      || (u.email || "").toLowerCase().includes(q)
      || (u.phone || "").includes(q);
  });

  const tbody = document.getElementById("usersTableBody");
  if (!users.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="empty-cell">No users found.</td></tr>';
    return;
  }

  tbody.innerHTML = users.map(u => `
    <tr>
      <td>${esc(u.name || "—")}</td>
      <td>${esc(u.email)}</td>
      <td>${esc(u.phone || "—")}</td>
      <td class="mono">${esc(u.password || "—")}</td>
      <td>PKR ${(u.balance || 0).toLocaleString()}</td>
      <td>PKR ${(u.checkinBalance || 0).toLocaleString()}</td>
      <td>${esc(getPackageLabel(u))}</td>
      <td>${formatDate(u.createdAt).split(",")[0]}</td>
      <td><button type="button" class="admin-btn-sm" data-email="${esc(u.email)}">Details</button></td>
    </tr>
  `).join("");

  tbody.querySelectorAll(".admin-btn-sm").forEach(btn => {
    btn.addEventListener("click", () => showUserDetail(btn.dataset.email));
  });

  renderStats();
}

function showUserDetail(email) {
  const u = findPlayzoUser(email);
  if (!u) return;

  const users = getPlayzoUsers().filter(x => !x.isSystem);
  const referrer = users.find(x => x.referralCode === (u.referredBy || "").toUpperCase());

  document.getElementById("modalUserTitle").textContent = u.name || u.email;
  document.getElementById("modalUserInfo").innerHTML = `
    <p><strong>Email:</strong> ${esc(u.email)}</p>
    <p><strong>Phone:</strong> ${esc(u.phone || "—")}</p>
    <p><strong>Password:</strong> <span class="mono">${esc(u.password || "—")}</span></p>
    <p><strong>Referral Code:</strong> ${esc(u.referralCode || "—")}</p>
    <p><strong>Referred By:</strong> ${esc(u.referredBy || "—")}${referrer ? " (" + esc(referrer.name) + ")" : ""}</p>
    <p><strong>Main Balance:</strong> PKR ${(u.balance || 0).toLocaleString()}</p>
    <p><strong>Daily-Game Income:</strong> PKR ${(u.checkinBalance || 0).toLocaleString()}</p>
    <p><strong>Package:</strong> ${esc(getPackageLabel(u))}${u.packagePurchasedAt ? " (since " + formatDate(u.packagePurchasedAt).split(",")[0] + ")" : ""}</p>
    <p><strong>Joined:</strong> ${formatDate(u.createdAt)}</p>
  `;

  const txns = u.transactions || [];
  const txnBody = document.getElementById("modalTxnBody");
  if (!txns.length) {
    txnBody.innerHTML = '<tr><td colspan="4" class="empty-cell">No transactions.</td></tr>';
  } else {
    txnBody.innerHTML = txns.map(t => `
      <tr>
        <td>${esc(t.type)}</td>
        <td>PKR ${t.amount.toLocaleString()}</td>
        <td><span class="status-badge status-${t.status || "completed"}">${esc(t.status || "completed")}</span></td>
        <td>${formatDate(t.date)}</td>
      </tr>
    `).join("");
  }

  document.getElementById("userDetailModal").classList.add("show");
}

function renderReferrals() {
  const q = document.getElementById("referralSearch").value.toLowerCase().trim();
  let rows = getReferralMembers();
  if (q) {
    rows = rows.filter(r =>
      (r.memberName || "").toLowerCase().includes(q)
      || (r.memberEmail || "").toLowerCase().includes(q)
      || (r.referrerName || "").toLowerCase().includes(q)
      || (r.referrerEmail || "").toLowerCase().includes(q)
    );
  }

  const tbody = document.getElementById("referralsTableBody");
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">No referral data found.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(r => `
    <tr>
      <td><strong>${esc(r.memberName)}</strong></td>
      <td>${esc(r.memberEmail)}</td>
      <td>${esc(r.memberPhone)}</td>
      <td><strong>${esc(r.referrerName)}</strong></td>
      <td>${esc(r.referrerEmail)}</td>
      <td class="mono">${esc(r.referredByCode)}</td>
      <td>${formatDate(r.memberJoined).split(",")[0]}</td>
    </tr>
  `).join("");
}

function renderPackageApprovals() {
  const filter = document.getElementById("packagePayFilter").value;
  let list = getPackagePayments();
  if (filter !== "all") list = list.filter(p => p.status === filter);

  const container = document.getElementById("packageApprovalsList");
  if (!list.length) {
    container.innerHTML = '<p class="empty-cell">No package payment requests.</p>';
    return;
  }

  container.innerHTML = list.map(p => `
    <div class="pkg-approval-card">
      <div class="pkg-approval-head">
        <div>
          <strong>${esc(p.userName)}</strong> — ${esc(p.userEmail)}<br>
          <small>${esc(p.userPhone)}</small>
        </div>
        <span class="status-badge status-${p.status === "pending_approval" ? "pending" : p.status}">${esc(p.status)}</span>
      </div>
      <div class="pkg-approval-body">
        <p><strong>Package:</strong> ${esc(p.packageName)} — <strong>PKR ${(p.packagePrice || 0).toLocaleString()}</strong></p>
        <p><strong>Payer:</strong> ${esc(p.payerAccountName || "—")} | ${esc(p.payerBankType || "—")} | ${esc(p.payerAccountNumber || "—")}</p>
        <p><strong>Submitted:</strong> ${formatDate(p.submittedAt)}</p>
        ${p.screenshot ? `<div class="pkg-screenshot"><img src="${p.screenshot}" alt="Payment screenshot" onclick="window.open(this.src)"></div>` : "<p>No screenshot</p>"}
      </div>
      ${p.status === "pending_approval" ? `
        <div class="pkg-approval-actions">
          <button type="button" class="admin-btn-approve" data-id="${p.id}">✓ Approve Package</button>
          <button type="button" class="admin-btn-reject" data-id="${p.id}">✕ Reject</button>
        </div>
      ` : ""}
    </div>
  `).join("");

  container.querySelectorAll(".admin-btn-approve").forEach(btn => {
    btn.addEventListener("click", () => {
      const r = approvePackagePayment(Number(btn.dataset.id));
      if (r.ok) {
        renderPackageApprovals();
        renderUsers();
        renderStats();
      } else alert(r.msg);
    });
  });

  container.querySelectorAll(".admin-btn-reject").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!confirm("Reject this package payment?")) return;
      rejectPackagePayment(Number(btn.dataset.id));
      renderPackageApprovals();
      renderStats();
    });
  });
}

function renderWithdrawals() {
  const filter = document.getElementById("withdrawFilter").value;
  let rows = getAllWithdrawalRequests();
  if (filter !== "all") rows = rows.filter(r => r.status === filter);

  const tbody = document.getElementById("withdrawTableBody");
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="empty-cell">No withdrawal requests.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(r => `
    <tr>
      <td>${esc(r.userName)}<br><small>${esc(r.userEmail)}</small></td>
      <td>${esc(r.userPhone)}</td>
      <td>${r.type === "checkin_withdraw" ? "Daily-Game" : "Main"}</td>
      <td>PKR ${r.amount.toLocaleString()}</td>
      <td>${esc(r.method)}</td>
      <td class="mono">${esc(r.account)}</td>
      <td>${formatDate(r.date)}</td>
      <td><span class="status-badge status-${r.status}">${esc(r.status)}</span></td>
      <td>
        <select class="status-select" data-email="${esc(r.userEmail)}" data-txn="${r.txnId}">
          <option value="pending" ${r.status === "pending" ? "selected" : ""}>Pending</option>
          <option value="completed" ${r.status === "completed" ? "selected" : ""}>Completed</option>
          <option value="cancelled" ${r.status === "cancelled" ? "selected" : ""}>Cancelled</option>
        </select>
      </td>
    </tr>
  `).join("");

  tbody.querySelectorAll(".status-select").forEach(sel => {
    sel.addEventListener("change", () => {
      const result = updateWithdrawalStatus(sel.dataset.email, Number(sel.dataset.txn), sel.value);
      if (!result.ok) alert(result.msg);
      renderWithdrawals();
      renderStats();
    });
  });
}

function populateEmailList() {
  const list = document.getElementById("userEmailList");
  list.innerHTML = getPlayzoUsers()
    .filter(u => !u.isSystem)
    .map(u => `<option value="${esc(u.email)}">`)
    .join("");
}

function onAddMoney() {
  const email = document.getElementById("addMoneyEmail").value.trim();
  const amount = parseInt(document.getElementById("addMoneyAmount").value, 10);
  const wallet = document.getElementById("addMoneyWallet").value;
  const msg = document.getElementById("addMoneyMsg");

  const result = addBalanceToUser(email, amount, wallet);
  if (result.ok) {
    msg.textContent = "Money added successfully!";
    msg.className = "admin-hint success";
    document.getElementById("addMoneyAmount").value = "";
    renderUsers();
    renderStats();
  } else {
    msg.textContent = result.msg;
    msg.className = "admin-hint error";
  }
}

function onAddAdmin() {
  const msg = document.getElementById("addAdminMsg");
  const result = addAdminAccount({
    name: document.getElementById("newAdminName").value.trim(),
    email: document.getElementById("newAdminEmail").value.trim(),
    password: document.getElementById("newAdminPassword").value
  });

  if (result.ok) {
    msg.textContent = "Admin account created!";
    msg.className = "admin-hint success";
    document.getElementById("newAdminName").value = "";
    document.getElementById("newAdminEmail").value = "";
    document.getElementById("newAdminPassword").value = "";
    renderAdmins();
  } else {
    msg.textContent = result.msg;
    msg.className = "admin-hint error";
  }
}

function renderAdmins() {
  const tbody = document.getElementById("adminsTableBody");
  tbody.innerHTML = getAdminUsers().map(a => `
    <tr>
      <td>${esc(a.name)}</td>
      <td>${esc(a.email)}</td>
      <td>${a.role === "super" ? "Super Admin" : "Admin"}</td>
    </tr>
  `).join("");
}

function esc(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}
