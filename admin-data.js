/* ============================================
   PLAYZO ADMIN - READ/WRITE PLAYZO USER DATA
   Shares localStorage with main Playzo site
   ============================================ */

const PLAYZO_USERS_KEY = "playzo_users";

const PACKAGE_NAMES = {
  starter: "Starter",
  basic: "Basic",
  standard: "Standard",
  premium: "Premium",
  ultimate: "Ultimate"
};

const PACKAGE_SPECS = {
  starter: { adsPerDay: 20, pkrPerAd: 10, referralPercent: 0 },
  basic: { adsPerDay: 15, pkrPerAd: 20, referralPercent: 0 },
  standard: { adsPerDay: 15, pkrPerAd: 25, referralPercent: 30 },
  premium: { adsPerDay: 12, pkrPerAd: 35, referralPercent: 45 },
  ultimate: { adsPerDay: 10, pkrPerAd: 40, referralPercent: 50 }
};

const PACKAGE_PRICES = {
  starter: 500,
  basic: 800,
  standard: 1400,
  premium: 1800,
  ultimate: 2500
};

const PACKAGE_PAYMENTS_KEY = "playzo_package_payments";

function getPlayzoUsers() {
  try {
    const raw = localStorage.getItem(PLAYZO_USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePlayzoUsers(users) {
  localStorage.setItem(PLAYZO_USERS_KEY, JSON.stringify(users));
}

function findPlayzoUser(email) {
  return getPlayzoUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
}

function updatePlayzoUser(email, updates) {
  const users = getPlayzoUsers();
  const idx = users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
  if (idx === -1) return false;
  users[idx] = { ...users[idx], ...updates };
  savePlayzoUsers(users);
  return true;
}

function getPackageLabel(user) {
  if (!user.activePackage) return "None";
  return PACKAGE_NAMES[user.activePackage] || user.activePackage;
}

function getAllWithdrawalRequests() {
  const rows = [];
  getPlayzoUsers().forEach(user => {
    if (user.isSystem) return;
    (user.transactions || []).forEach(txn => {
      if (txn.type === "withdraw" || txn.type === "checkin_withdraw") {
        rows.push({
          txnId: txn.id,
          userEmail: user.email,
          userName: user.name || "—",
          userPhone: user.phone || "—",
          type: txn.type,
          amount: txn.amount,
          method: txn.method || "—",
          account: txn.account || "—",
          status: txn.status || "pending",
          date: txn.date
        });
      }
    });
  });
  rows.sort((a, b) => new Date(b.date) - new Date(a.date));
  return rows;
}

function updateWithdrawalStatus(userEmail, txnId, newStatus) {
  const users = getPlayzoUsers();
  const idx = users.findIndex(u => u.email.toLowerCase() === userEmail.toLowerCase());
  if (idx === -1) return { ok: false, msg: "User not found." };

  const user = users[idx];
  const txns = user.transactions || [];
  const tIdx = txns.findIndex(t => t.id === txnId);
  if (tIdx === -1) return { ok: false, msg: "Transaction not found." };

  const txn = txns[tIdx];
  const oldStatus = txn.status || "pending";
  if (oldStatus === newStatus) return { ok: true };

  if (newStatus === "cancelled" && oldStatus === "pending") {
    if (txn.type === "withdraw") {
      user.balance = (user.balance || 0) + txn.amount;
    } else if (txn.type === "checkin_withdraw") {
      user.checkinBalance = (user.checkinBalance || 0) + txn.amount;
    }
  }

  if (newStatus === "pending" && oldStatus === "cancelled") {
    if (txn.type === "withdraw") {
      user.balance = Math.max(0, (user.balance || 0) - txn.amount);
    } else if (txn.type === "checkin_withdraw") {
      user.checkinBalance = Math.max(0, (user.checkinBalance || 0) - txn.amount);
    }
  }

  txns[tIdx] = { ...txn, status: newStatus };
  user.transactions = txns;
  users[idx] = user;
  savePlayzoUsers(users);
  return { ok: true };
}

function addBalanceToUser(email, amount, wallet) {
  const user = findPlayzoUser(email);
  if (!user) return { ok: false, msg: "User not found." };
  if (!amount || amount <= 0) return { ok: false, msg: "Invalid amount." };

  const updates = {};
  if (wallet === "daily") {
    updates.checkinBalance = (user.checkinBalance || 0) + amount;
    const txns = user.transactions || [];
    txns.unshift({
      id: Date.now(),
      type: "spin_earn",
      amount,
      status: "completed",
      date: new Date().toISOString(),
      note: "Added by admin"
    });
    updates.transactions = txns;
  } else {
    updates.balance = (user.balance || 0) + amount;
    const txns = user.transactions || [];
    txns.unshift({
      id: Date.now(),
      type: "bonus",
      amount,
      status: "completed",
      date: new Date().toISOString(),
      note: "Added by admin"
    });
    updates.transactions = txns;
  }

  updatePlayzoUser(email, updates);
  return { ok: true };
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString();
}

function getUserStats() {
  const users = getPlayzoUsers().filter(u => !u.isSystem);
  return {
    totalUsers: users.length,
    totalMainBalance: users.reduce((s, u) => s + (u.balance || 0), 0),
    totalDailyBalance: users.reduce((s, u) => s + (u.checkinBalance || 0), 0),
    pendingWithdrawals: getAllWithdrawalRequests().filter(w => w.status === "pending").length,
    pendingPackages: getPackagePayments().filter(p => p.status === "pending_approval").length
  };
}

function getPackagePayments() {
  try {
    const raw = localStorage.getItem(PACKAGE_PAYMENTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePackagePayments(list) {
  localStorage.setItem(PACKAGE_PAYMENTS_KEY, JSON.stringify(list));
}

function getReferralMembers() {
  const users = getPlayzoUsers().filter(u => !u.isSystem);
  return users.map(member => {
    const referrer = users.find(u => u.referralCode === (member.referredBy || "").toUpperCase());
    return {
      memberName: member.name || "—",
      memberEmail: member.email,
      memberPhone: member.phone || "—",
      memberJoined: member.createdAt,
      referredByCode: member.referredBy || "—",
      referrerName: referrer ? referrer.name : "—",
      referrerEmail: referrer ? referrer.email : "—",
      referrerPhone: referrer ? referrer.phone : "—"
    };
  }).sort((a, b) => new Date(b.memberJoined || 0) - new Date(a.memberJoined || 0));
}

function approvePackagePayment(paymentId) {
  const list = getPackagePayments();
  const idx = list.findIndex(p => p.id === paymentId);
  if (idx === -1) return { ok: false, msg: "Payment not found." };
  const payment = list[idx];
  if (payment.status !== "pending_approval") return { ok: false, msg: "Already processed." };

  const spec = PACKAGE_SPECS[payment.packageId] || { adsPerDay: 0, pkrPerAd: 0, referralPercent: 0 };

  updatePlayzoUser(payment.userEmail, {
    activePackage: payment.packageId,
    packageName: payment.packageName,
    packagePrice: payment.packagePrice,
    adsPerDay: spec.adsPerDay,
    pkrPerAd: spec.pkrPerAd,
    referralPercent: spec.referralPercent,
    packagePurchasedAt: new Date().toISOString(),
    packageApprovalPending: false,
    packageApprovedNotice: {
      packageName: payment.packageName,
      packageId: payment.packageId,
      seen: false,
      approvedAt: new Date().toISOString()
    }
  });

  list[idx] = { ...payment, status: "approved", approvedAt: new Date().toISOString() };
  savePackagePayments(list);
  return { ok: true };
}

function rejectPackagePayment(paymentId) {
  const list = getPackagePayments();
  const idx = list.findIndex(p => p.id === paymentId);
  if (idx === -1) return { ok: false, msg: "Not found." };
  list[idx] = { ...list[idx], status: "rejected" };
  savePackagePayments(list);
  updatePlayzoUser(list[idx].userEmail, { packageApprovalPending: false });
  return { ok: true };
}
