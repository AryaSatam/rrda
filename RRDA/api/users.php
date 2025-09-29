<?php
// api/users.php
require __DIR__ . '/bootstrap.php';

$pdo = db();
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

function user_public(array $u): array {
  return [
    'id' => (int)$u['id'],
    'name' => $u['name'],
    'email' => $u['email'],
    'phone' => $u['phone'],
    'role' => $u['role'],
    'status' => $u['status'],
    'created_at' => $u['created_at'],
  ];
}

function admin_guard() { require_admin(); }

if ($method === 'GET' && $action === 'list') {
  admin_guard();
  $q = strtolower(trim((string)($_GET['q'] ?? '')));
  $role = $_GET['role'] ?? '';
  $status = $_GET['status'] ?? '';
  $page = max(1, (int)($_GET['page'] ?? 1));
  $size = min(100, max(1, (int)($_GET['size'] ?? 20)));
  $off = ($page - 1) * $size;

  $where = [];
  $params = [];
  if ($q !== '') { $where[] = '(lower(name) LIKE ? OR lower(email) LIKE ?)'; $params[] = "%$q%"; $params[] = "%$q%"; }
  if (in_array($role, ['admin','instructor','student'], true)) { $where[] = 'role = ?'; $params[] = $role; }
  if (in_array($status, ['active','inactive'], true)) { $where[] = 'status = ?'; $params[] = $status; }
  $sqlWhere = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

  $stmt = $pdo->prepare("SELECT COUNT(1) AS c FROM users $sqlWhere");
  $stmt->execute($params);
  $total = (int)$stmt->fetch()['c'];

  $stmt = $pdo->prepare("SELECT * FROM users $sqlWhere ORDER BY created_at DESC LIMIT ? OFFSET ?");
  $params2 = $params;
  $params2[] = $size; $params2[] = $off;
  $stmt->execute($params2);
  $rows = $stmt->fetchAll();
  respond(['total' => $total, 'items' => array_map('user_public', $rows)]);
}

if ($method === 'GET' && $action === 'stats') {
  admin_guard();
  $stats = [
    'total' => (int)$pdo->query('SELECT COUNT(1) FROM users')->fetchColumn(),
    'active' => (int)$pdo->query("SELECT COUNT(1) FROM users WHERE status='active'")->fetchColumn(),
    'instructors' => (int)$pdo->query("SELECT COUNT(1) FROM users WHERE role='instructor'")->fetchColumn(),
    'students' => (int)$pdo->query("SELECT COUNT(1) FROM users WHERE role='student'")->fetchColumn(),
  ];
  respond($stats);
}

if ($method === 'PATCH' && $action === 'update') {
  admin_guard();
  require_csrf();
  $b = json_body();
  $id = (int)($b['id'] ?? 0);
  if ($id <= 0) respond(['error' => 'Invalid id'], 400);
  $name = isset($b['name']) ? sanitize_string((string)$b['name']) : null;
  $phone = isset($b['phone']) ? sanitize_string((string)$b['phone']) : null;
  $role = isset($b['role']) ? (string)$b['role'] : null;
  $status = isset($b['status']) ? (string)$b['status'] : null;

  // Prevent multiple admins by escalation
  if ($role === 'admin') {
    $count = (int)$pdo->query("SELECT COUNT(1) FROM users WHERE role='admin'")->fetchColumn();
    $currentIsAdmin = (int)$pdo->query("SELECT COUNT(1) FROM users WHERE id=$id AND role='admin'")->fetchColumn();
    if ($count >= 1 && !$currentIsAdmin) respond(['error' => 'Only one admin user is allowed'], 400);
  }

  $sets = [];$params = [];
  if ($name !== null) { $sets[] = 'name = ?'; $params[] = $name; }
  if ($phone !== null) { $sets[] = 'phone = ?'; $params[] = $phone; }
  if ($role !== null && in_array($role, ['student','instructor','admin'], true)) { $sets[] = 'role = ?'; $params[] = $role; }
  if ($status !== null && in_array($status, ['active','inactive'], true)) { $sets[] = 'status = ?'; $params[] = $status; }
  if (!$sets) respond(['error' => 'No changes'], 400);
  $params[] = $id;
  $stmt = $pdo->prepare('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?');
  $stmt->execute($params);
  respond(['ok' => true]);
}

if ($method === 'DELETE' && $action === 'delete') {
  admin_guard();
  require_csrf();
  $id = (int)($_GET['id'] ?? 0);
  if ($id <= 0) respond(['error' => 'Invalid id'], 400);
  // Prevent deletion of admin account
  $stmt = $pdo->prepare("SELECT role FROM users WHERE id=?");
  $stmt->execute([$id]);
  $role = $stmt->fetchColumn();
  if ($role === 'admin') respond(['error' => 'Cannot delete admin account'], 400);
  $pdo->prepare('DELETE FROM users WHERE id=?')->execute([$id]);
  respond(['ok' => true]);
}

respond(['error' => 'Not found'], 404);
