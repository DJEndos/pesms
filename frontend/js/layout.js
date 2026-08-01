const NAV_ITEMS = {
  student: [
    { href: 'dashboard-student.html', label: 'My submissions', icon: '📁' },
    { href: 'submit-project.html', label: 'Submit project', icon: '⬆️' },
    { href: 'profile.html', label: 'My profile', icon: '👤' },
  ],
  lecturer: [
    { href: 'dashboard-lecturer.html', label: 'Review queue', icon: '📋' },
    { href: 'profile.html', label: 'My profile', icon: '👤' },
  ],
  admin: [
    { href: 'dashboard-admin.html', label: 'Overview', icon: '📊' },
    { href: 'admin-users.html', label: 'Manage users', icon: '🧑‍🤝‍🧑' },
    { href: 'admin-logs.html', label: 'Activity log', icon: '🗒️' },
    { href: 'profile.html', label: 'My profile', icon: '👤' },
  ],
};

const ROLE_TITLES = {
  student: 'Student',
  lecturer: 'Lecturer',
  admin: 'Administrator',
};

function renderSidebar(activeHref) {
  const user = Session.getUser();
  if (!user) return;

  const items = NAV_ITEMS[user.role] || [];
  const navHtml = items
    .map(
      (item) => `
      <a href="${item.href}" class="${item.href === activeHref ? 'active' : ''}">
        <span>${item.icon}</span> ${item.label}
      </a>`
    )
    .join('');

  const sidebarEl = document.getElementById('sidebar');
  if (!sidebarEl) return;

  sidebarEl.innerHTML = `
    <div class="sidebar-brand">
      PESMS
      <small>Heritage Polytechnic · CS Dept.</small>
    </div>
    <nav class="sidebar-nav">${navHtml}</nav>
    <div class="sidebar-footer">
      <div><span class="user-name">${user.firstName} ${user.lastName}</span></div>
      <div>${ROLE_TITLES[user.role] || user.role}</div>
      <button class="btn btn-outline-light btn-sm" onclick="logout()">Sign out</button>
    </div>
  `;
}
