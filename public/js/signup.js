document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const fullName = document.getElementById('fullName').value;
  const username = document.getElementById('username').value;
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirmPassword').value;
  const errorMsg = document.getElementById('errorMsg');

  if (password !== confirmPassword) {
    errorMsg.style.display = 'block';
    errorMsg.textContent = 'Passwords do not match!';
    return;
  }

  try {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, username, email, password })
    });

    const data = await res.json();

    if (res.ok) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data));
      window.location.href = 'home.html';
    } else {
      errorMsg.style.display = 'block';
      errorMsg.textContent = data.message || 'Signup failed. Please try again.';
    }
  } catch (error) {
    errorMsg.style.display = 'block';
    errorMsg.textContent = 'Server error. Please try again later.';
  }
});
