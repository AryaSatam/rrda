<?php
// api/bootstrap.php
declare(strict_types=1);

// Enable strict errors in development
ini_set('display_errors', '1');
ini_set('display_startup_errors', '1');
error_reporting(E_ALL);

if (session_status() === PHP_SESSION_NONE) {
  session_start();
}

header('Access-Control-Allow-Origin: *'); // adjust for production
header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(204);
  exit;
}

// CSRF token (double submit cookie pattern)
if (empty($_SESSION['csrf_token'])) {
  $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}
if (!isset($_COOKIE['csrf_token'])) {
  setcookie('csrf_token', $_SESSION['csrf_token'], [
    'expires' => time() + 3600 * 24,
    'path' => '/',
    'secure' => false, // set true with HTTPS
    'httponly' => false,
    'samesite' => 'Lax',
  ]);
}

function require_csrf(): void {
  $hdr = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
  if (!hash_equals($_SESSION['csrf_token'] ?? '', $hdr)) {
    http_response_code(403);
    echo json_encode(['error' => 'CSRF validation failed']);
    exit;
  }
}

function db(): PDO {
  static $pdo = null;
  if ($pdo) return $pdo;
  $dbPath = __DIR__ . '/../data/app.sqlite';
  $dir = dirname($dbPath);
  if (!is_dir($dir)) {
    mkdir($dir, 0777, true);
  }
  $pdo = new PDO('sqlite:' . $dbPath, null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  ]);
  $pdo->exec('PRAGMA foreign_keys = ON');
  return $pdo;
}

function json_body(): array {
  $raw = file_get_contents('php://input');
  $data = json_decode($raw ?: '[]', true);
  return is_array($data) ? $data : [];
}

function respond($data, int $code = 200): void {
  http_response_code($code);
  header('Content-Type: application/json');
  echo json_encode($data);
  exit;
}

function current_user(): ?array {
  return $_SESSION['user'] ?? null;
}

function require_admin(): void {
  $u = current_user();
  if (!$u || ($u['role'] ?? '') !== 'admin') {
    respond(['error' => 'Admin only'], 403);
  }
}

function sanitize_string(string $s): string {
  return trim(filter_var($s, FILTER_UNSAFE_RAW, FILTER_FLAG_STRIP_LOW));
}

function password_hash_safe(string $p): string { return password_hash($p, PASSWORD_BCRYPT); }
function password_verify_safe(string $p, string $h): bool { return password_verify($p, $h); }
