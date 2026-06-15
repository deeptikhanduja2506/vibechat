document.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('token');
  let user = JSON.parse(localStorage.getItem('user'));
  
  if (!token || !user) {
    window.location.href = 'login.html';
    return;
  }

  // Apply theme
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);

  const profilePreview = document.getElementById('profilePreview');
  const usernameInput = document.getElementById('usernameInput');
  const emailInput = document.getElementById('emailInput');
  const imgInput = document.getElementById('imgInput');
  const changeImgBtn = document.getElementById('changeImgBtn');

  // Populate data
  profilePreview.src = user.profileImage;
  usernameInput.value = user.username;
  emailInput.value = user.email;

  // Image trigger
  changeImgBtn.onclick = () => imgInput.click();
  imgInput.onchange = () => {
    if (imgInput.files[0]) {
      profilePreview.src = URL.createObjectURL(imgInput.files[0]);
    }
  };

  // Submit update
  document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData();
    formData.append('username', usernameInput.value);
    if (imgInput.files[0]) {
      formData.append('profileImage', imgInput.files[0]);
    }

    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }, // No Content-Type for FormData
        body: formData
      });

      if (res.ok) {
        const updatedUser = await res.json();
        localStorage.setItem('user', JSON.stringify(updatedUser));
        localStorage.setItem('token', updatedUser.token); // Refresh token if needed
        
        const successMsg = document.getElementById('successMsg');
        successMsg.style.display = 'block';
        setTimeout(() => successMsg.style.display = 'none', 3000);
      } else {
        alert('Failed to update profile');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating profile');
    }
  });
});
