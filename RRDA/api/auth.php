<?php
// api/auth.php
require __DIR__ . '/bootstrap.php';

$pdo = db();
$method = $_SERVER['REQUEST_METHOD'];
$path = $_GET['action'] ?? '';

function get_user_by_email(PDO $pdo, string $email): ?array {
  $stmt = $pdo->prepare('SELECT * FROM users WHERE lower(email)=lower(?) LIMIT 1');
  $stmt->execute([$email]);
  $u = $stmt->fetch();
  return $u ?: null;
}

if ($method === 'POST' && $path === 'register') {
  require_csrf();
  $b = json_body();
  $name = sanitize_string($b['name'] ?? '');
  $email = strtolower(trim((string)($b['email'] ?? '')));
  $phone = sanitize_string($b['phone'] ?? '');
  $password = (string)($b['password'] ?? '');
  $role = (string)($b['role'] ?? 'student');

  if (!$name || !$email || !$password) respond(['error' => 'Missing fields'], 400);
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) respond(['error' => 'Invalid email'], 400);
  if (!in_array($role, ['student','instructor','admin'], true)) respond(['error' => 'Invalid role'], 400);

  if (get_user_by_email($pdo, $email)) respond(['error' => 'Email already exists'], 409);

  try {
    $stmt = $pdo->prepare('INSERT INTO users(name,email,phone,password_hash,role,status) VALUES(?,?,?,?,?,"active")');
    $stmt->execute([$name, $email, $phone, password_hash_safe($password), $role]);
  } catch (Throwable $e) {
    respond(['error' => $e->getMessage()], 400);
  }
  respond(['ok' => true]);
}

// Check if an admin exists
if ($method === 'GET' && $path === 'adminExists') {
  $count = (int)$pdo->query("SELECT COUNT(1) FROM users WHERE role='admin'")->fetchColumn();
  respond(['exists' => $count > 0]);
}

// Check if email is available
if ($method === 'GET' && $path === 'emailAvailable') {
  $email = strtolower(trim((string)($_GET['email'] ?? '')));
  if (!$email || !filter_var($email, FILTER_VALIDATE_EMAIL)) respond(['available' => false, 'error' => 'Invalid email'], 400);
  $stmt = $pdo->prepare('SELECT 1 FROM users WHERE lower(email)=lower(?) LIMIT 1');
  $stmt->execute([$email]);
  $exists = (bool)$stmt->fetchColumn();
  respond(['available' => !$exists]);
}

if ($method === 'POST' && $path === 'login') {
  require_csrf();
  $b = json_body();
  $email = strtolower(trim((string)($b['email'] ?? '')));
  $password = (string)($b['password'] ?? '');

  $u = get_user_by_email($pdo, $email);
  if (!$u || !password_verify_safe($password, $u['password_hash'])) {
    respond(['error' => 'Invalid credentials'], 401);
  }
  if ($u['status'] !== 'active') respond(['error' => 'Account inactive'], 403);

  $_SESSION['user'] = [
    'id' => (int)$u['id'],
    'name' => $u['name'],
    'email' => $u['email'],
    'role' => $u['role'],
    'status' => $u['status'],
  ];
  respond(['ok' => true, 'user' => $_SESSION['user']]);
}

if ($method === 'POST' && $path === 'logout') {
  require_csrf();
  $_SESSION['user'] = null;
  respond(['ok' => true]);
}

if ($method === 'GET' && $path === 'me') {
  $u = current_user();
  if (!$u) respond(['user' => null]);
  respond(['user' => $u]);
}

respond(['error' => 'Not found'], 404);
