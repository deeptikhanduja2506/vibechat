document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const errorMsg = document.getElementById('errorMsg');
  
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    const data = await res.json();
    
    if (res.ok) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data));
      window.location.href = 'home.html';
    } else {
      errorMsg.textContent = data.message || 'Login failed';
    }
  } catch (error) {
    errorMsg.textContent = 'An error occurred during login.';
  }
});

const forgotModal = document.getElementById('forgotModal');
const resetMsg = document.getElementById('resetMsg');
const newPasswordSection = document.getElementById('newPasswordSection');

document.getElementById('openForgotBtn').onclick = (e) => {
  e.preventDefault();
  forgotModal.style.display = 'flex';
};

document.getElementById('closeForgotBtn').onclick = () => {
  forgotModal.style.display = 'none';
  resetMsg.textContent = '';
  newPasswordSection.style.display = 'none';
};

document.getElementById('sendResetCodeBtn').onclick = async () => {
  const email = document.getElementById('resetEmailInput').value;
  if(!email) return alert('Enter email');
  try {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await res.json();
    if(res.ok) {
      resetMsg.style.color = 'var(--success)';
      // NO MORE MOCK TOKEN: Display clean success message
      resetMsg.textContent = data.message;
      newPasswordSection.style.display = 'block';
    } else {
      resetMsg.style.color = 'var(--danger)';
      resetMsg.textContent = data.message;
    }
  } catch(err) { console.error(err); }
};

document.getElementById('applyNewPasswordBtn').onclick = async () => {
  const token = document.getElementById('resetTokenInput').value;
  const password = document.getElementById('newPasswordInput').value;
  if(password.length < 8) return alert('Password must be at least 8 characters');
  
  try {
    const res = await fetch('/api/auth/reset-password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password })
    });
    const data = await res.json();
    if(res.ok) {
      alert('Password reset successful! You can now log in.');
      window.location.reload();
    } else {
      alert(data.message);
    }
  } catch(err) { console.error(err); }
};
