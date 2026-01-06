const http = require('http');

function postLogin() {
    const data = JSON.stringify({
        email: 'test@example.com',
        password: '123456'
    });

    const options = {
        hostname: 'localhost',
        port: 8080,
        path: '/auth/login',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': data.length
        }
    };

    const req = http.request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => body += chunk);
        res.on('end', () => {
            console.log('Login Response:', body);
            try {
                const json = JSON.parse(body);
                if (json.token) {
                    getProfile(json.token);
                } else {
                    console.error('No token in login response');
                }
            } catch (e) {
                console.error('Failed to parse login response:', e);
            }
        });
    });

    req.on('error', (e) => {
        console.error('Login Request Failed:', e.message);
    });

    req.write(data);
    req.end();
}

function getProfile(token) {
    const options = {
        hostname: 'localhost',
        port: 8080,
        path: '/profile',
        method: 'GET',
        headers: {
            'Authorization': token
        }
    };

    const req = http.request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => body += chunk);
        res.on('end', () => {
            console.log('Profile Response Status:', res.statusCode);
            console.log('Profile Response Body Preview:', body.substring(0, 100));
        });
    });

    req.on('error', (e) => {
        console.error('Profile Request Failed:', e.message);
    });

    req.end();
}

postLogin();
