<?php
// api/migrate.php
require __DIR__ . '/bootstrap.php';

$pdo = db();

$pdo->exec('CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ("admin","instructor","student")),
  status TEXT NOT NULL DEFAULT "active" CHECK(status IN ("active","inactive")),
  created_at TEXT NOT NULL DEFAULT (datetime("now"))
)');

// Single admin restriction using trigger
$pdo->exec('CREATE TRIGGER IF NOT EXISTS one_admin_only
BEFORE INSERT ON users
FOR EACH ROW
WHEN NEW.role = "admin" AND (SELECT COUNT(1) FROM users WHERE role = "admin") >= 1
BEGIN
  SELECT RAISE(ABORT, "Only one admin user is allowed");
END;');

// Also restrict updates changing role to admin if one already exists (and not the same record)
$pdo->exec('CREATE TRIGGER IF NOT EXISTS one_admin_only_update
BEFORE UPDATE OF role ON users
FOR EACH ROW
WHEN NEW.role = "admin" AND OLD.role <> "admin" AND (SELECT COUNT(1) FROM users WHERE role = "admin") >= 1
BEGIN
  SELECT RAISE(ABORT, "Only one admin user is allowed");
END;');

respond(["ok" => true]);
