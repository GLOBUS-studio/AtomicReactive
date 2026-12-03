<?php

use PHPUnit\Framework\TestCase;

class AuthTest extends TestCase {
    private string $usersFile;

    protected function setUp(): void {
        auth_reset_statics();
        $this->usersFile = temp_users_file([
            'alice' => [
                'password' => AtomicAuth::hashPassword('secret'),
                'roles' => ['user'],
                'tokenTTL' => 3600
            ],
            'admin' => [
                'password' => AtomicAuth::hashPassword('admin'),
                'roles' => ['admin'],
                'tokenTTL' => 3600
            ]
        ]);
        AtomicAuth::init(['usersFile' => $this->usersFile, 'secret' => 'test-secret']);
    }

    protected function tearDown(): void {
        @unlink($this->usersFile);
    }

    public function testLoginSuccessAndValidation() {
        $result = AtomicAuth::login('alice', 'secret');
        $this->assertTrue($result['success']);
        $this->assertSame('alice', $result['username']);
        $this->assertSame(['user'], $result['roles']);
        $this->assertGreaterThan(time(), $result['expires']);

        $token = $result['token'];
        $data = AtomicAuth::validateToken($token);
        $this->assertSame('alice', $data['username']);
        $this->assertTrue(AtomicAuth::checkPermission('user', $token));
        $this->assertFalse(AtomicAuth::checkPermission('admin', $token));
        $this->assertTrue(AtomicAuth::checkPermission('admin', AtomicAuth::login('admin', 'admin')['token']));
    }

    public function testLoginFailuresAndBruteForce() {
        $this->assertFalse(AtomicAuth::login('missing', 'x')['success']);
        $this->assertFalse(AtomicAuth::login('alice', 'wrong')['success']);
        $this->assertFalse(AtomicAuth::login('alice', 'wrong')['success']);
        $this->assertFalse(AtomicAuth::login('alice', 'wrong')['success']);
        $this->assertFalse(AtomicAuth::login('alice', 'wrong')['success']);
        $this->assertFalse(AtomicAuth::login('alice', 'wrong')['success']);

        $this->expectException(Exception::class);
        AtomicAuth::login('alice', 'secret');
    }

    public function testExpiredTokenIsRemoved() {
        $token = AtomicAuth::login('alice', 'secret')['token'];
        $reflection = new ReflectionClass(AtomicAuth::class);
        $property = $reflection->getProperty('authTokens');
        $tokens = $property->getValue();
        $tokens[$token]['expires'] = time() - 1;
        $property->setValue(null, $tokens);

        $this->assertFalse(AtomicAuth::validateToken($token));
        $this->assertFalse(AtomicAuth::validateToken('missing'));
    }

    public function testLogoutRemovesToken() {
        $token = AtomicAuth::login('alice', 'secret')['token'];
        $this->assertTrue(AtomicAuth::logout($token));
        $this->assertFalse(AtomicAuth::logout($token));
        $this->assertFalse(AtomicAuth::validateToken($token));
    }

    public function testCheckPermissionReadsAuthorizationHeader() {
        $token = AtomicAuth::login('alice', 'secret')['token'];
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $token;
        $this->assertTrue(AtomicAuth::checkPermission('user'));
        unset($_SERVER['HTTP_AUTHORIZATION']);
        $this->assertFalse(AtomicAuth::checkPermission('user'));
    }

    public function testProtectHandler() {
        $open = AtomicAuth::protectHandler(fn($request) => $request);
        $this->assertSame('x', $open('x'));

        $token = AtomicAuth::login('alice', 'secret')['token'];
        $protected = AtomicAuth::protectHandler(fn($request) => $request, 'user');
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $token;
        $this->assertSame('x', $protected('x'));
        unset($_SERVER['HTTP_AUTHORIZATION']);
        $this->assertSame('Unauthorized', $protected('x')['error']);
    }

    public function testHashPasswordAndUserPersistence() {
        $hash = AtomicAuth::hashPassword('password');
        $this->assertTrue(password_verify('password', $hash));

        $this->assertTrue(AtomicAuth::addUser('new', 'p', ['user'], 60));
        $file = tempnam(sys_get_temp_dir(), 'atomic-save-');
        $this->assertTrue(AtomicAuth::saveUsersToFile($file));
        $this->assertTrue(AtomicAuth::loadUsersFromFile($file));
        $this->assertFalse(AtomicAuth::loadUsersFromFile($file . '.missing'));
        file_put_contents($file, '{bad');
        $this->assertFalse(AtomicAuth::loadUsersFromFile($file));
        unlink($file);

        $this->assertFalse(AtomicAuth::saveUsersToFile(sys_get_temp_dir() . '/missing-dir/users.json'));
    }

    public function testRestoreAuthFromSessionFormats() {
        auth_reset_statics();
        $_SESSION['atomic_auth'] = ['data' => json_encode(['t1' => ['expires' => time() + 10, 'username' => 'u']])];
        AtomicAuth::init(['usersFile' => $this->usersFile]);
        $this->assertSame('u', AtomicAuth::validateToken('t1')['username']);

        auth_reset_statics();
        $_SESSION['atomic_auth'] = ['t2' => ['expires' => time() + 10, 'username' => 'u2']];
        AtomicAuth::init(['usersFile' => $this->usersFile]);
        $this->assertSame('u2', AtomicAuth::validateToken('t2')['username']);
    }

    public function testCreateAuthHandler() {
        $handler = AtomicAuth::createAuthHandler();
        $login = $handler(['action' => 'login', 'username' => 'alice', 'password' => 'secret']);
        $this->assertTrue($login['success']);
        $token = $login['token'];
        $this->assertTrue($handler(['action' => 'validate', 'token' => $token])['valid']);
        $this->assertTrue($handler(['action' => 'logout', 'token' => $token])['success']);
        $this->assertSame('Unknown action', $handler(['action' => 'nope'])['error']);
    }

    public function testInitStartsSession() {
        session_write_close();
        AtomicAuth::init(['usersFile' => $this->usersFile, 'secret' => 's']);
        $this->assertSame(PHP_SESSION_ACTIVE, session_status());
    }

    public function testInitWithHttpsSetsSecureCookie() {
        session_write_close();
        $_SERVER['HTTPS'] = 'on';
        AtomicAuth::init(['usersFile' => $this->usersFile, 'secret' => 's']);
        $this->assertSame(PHP_SESSION_ACTIVE, session_status());
        unset($_SERVER['HTTPS']);
    }

    public function testExpiredTokensAreCleanedOnRestore() {
        auth_reset_statics();
        $_SESSION['atomic_auth'] = ['data' => ['old' => ['expires' => time() - 1]]];
        AtomicAuth::init(['usersFile' => $this->usersFile]);
        $this->assertFalse(AtomicAuth::validateToken('old'));
    }

    public function testMethodsInitializeWhenNeeded() {
        auth_reset_statics();
        $this->assertFalse(AtomicAuth::login('none', 'none')['success']);

        auth_reset_statics();
        $this->assertFalse(AtomicAuth::logout('none'));

        auth_reset_statics();
        $this->assertFalse(AtomicAuth::validateToken('none'));

        auth_reset_statics();
        $this->assertFalse(AtomicAuth::checkPermission('none', 'none'));

        auth_reset_statics();
        $this->assertTrue(AtomicAuth::addUser('new', 'p'));
    }
}
