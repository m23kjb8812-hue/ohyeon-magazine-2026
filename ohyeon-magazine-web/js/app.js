// 2026학년도 오현중학교 교지 원고 수집 및 관리 애플리케이션

const STORAGE_KEY = 'ohyeon_magazine_articles_2026_v2';

const CATEGORIES = {
  club: { name: '자율동아리', badgeClass: 'badge-club', icon: 'palette' },
  curriculum: { name: '교과활동', badgeClass: 'badge-curriculum', icon: 'book-open' },
  competition: { name: '대회 및 교외', badgeClass: 'badge-competition', icon: 'trophy' },
  event: { name: '학교 행사', badgeClass: 'badge-event', icon: 'sparkles' },
  essay: { name: '자유 기고', badgeClass: 'badge-essay', icon: 'feather' }
};

const STATUS_LABELS = {
  submitted: { name: '접수완료', class: 'status-submitted' },
  reviewing: { name: '검토중', class: 'status-reviewing' },
  confirmed: { name: '수록확정', class: 'status-confirmed' },
  revision: { name: '보완요청', class: 'status-revision' }
};

const state = {
  articles: [],
  activeTab: 'submit',
  filterCategory: 'all',
  searchQuery: '',
  uploadedPhotos: [],
  selectedArticleForModal: null,
  editingArticleId: null
};

document.addEventListener('DOMContentLoaded', () => {
  // 구버전 예시 데이터 정리
  if (localStorage.getItem('ohyeon_magazine_articles_2026')) {
    localStorage.removeItem('ohyeon_magazine_articles_2026');
  }

  loadArticles();
  initEventListeners();
  renderCurrentTab();
  updateStats();
  if (window.lucide) window.lucide.createIcons();
});

function loadArticles() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try { state.articles = JSON.parse(saved); }
    catch (e) { state.articles = []; }
  } else {
    state.articles = [];
    saveArticles();
  }
}

function saveArticles() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.articles));
  } catch (e) {
    showToast('저장 용량 초과 또는 저장 오류가 발생했습니다.', 'error');
  }
  updateStats();
}

function initEventListeners() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  const dropZone = document.getElementById('photoDropZone');
  const fileInput = document.getElementById('photoInput');
  if (dropZone && fileInput) {
    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('drag-active'); });
    dropZone.addEventListener('dragleave', (e) => { e.preventDefault(); dropZone.classList.remove('drag-active'); });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault(); dropZone.classList.remove('drag-active');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) handleImageFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) handleImageFiles(e.target.files);
    });
  }

  const contentTextarea = document.getElementById('articleContent');
  const charCountEl = document.getElementById('charCount');
  if (contentTextarea && charCountEl) {
    contentTextarea.addEventListener('input', () => {
      charCountEl.textContent = contentTextarea.value.length;
    });
  }

  const submitForm = document.getElementById('magazineSubmitForm');
  if (submitForm) submitForm.addEventListener('submit', handleFormSubmit);

  const cancelEditBtn = document.getElementById('cancelEditBtn');
  if (cancelEditBtn) cancelEditBtn.addEventListener('click', cancelEdit);

  const searchInput = document.getElementById('gallerySearch');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.trim().toLowerCase();
      renderGallery();
    });
  }

  const categoryFilters = document.getElementById('categoryFilters');
  if (categoryFilters) {
    categoryFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      state.filterCategory = btn.dataset.filter;
      categoryFilters.querySelectorAll('button').forEach(b => {
        b.classList.remove('bg-blue-600', 'text-white');
        b.classList.add('bg-white', 'text-slate-700', 'hover:bg-slate-100');
      });
      btn.classList.remove('bg-white', 'text-slate-700', 'hover:bg-slate-100');
      btn.classList.add('bg-blue-600', 'text-white');
      renderGallery();
    });
  }

  const modalCloseBtn = document.getElementById('closeModalBtn');
  const modalOverlay = document.getElementById('articleModal');
  if (modalCloseBtn && modalOverlay) {
    modalCloseBtn.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(); });
  }
}
function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll('.tab-btn').forEach(btn => {
    if (btn.dataset.tab === tabName) {
      btn.classList.add('bg-blue-600', 'text-white', 'shadow-sm');
      btn.classList.remove('text-slate-600', 'hover:text-slate-900', 'hover:bg-slate-100');
    } else {
      btn.classList.remove('bg-blue-600', 'text-white', 'shadow-sm');
      btn.classList.add('text-slate-600', 'hover:text-slate-900', 'hover:bg-slate-100');
    }
  });

  document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.add('hidden'));
  const activePane = document.getElementById('tab-' + tabName);
  if (activePane) {
    activePane.classList.remove('hidden');
    activePane.classList.add('fade-in');
  }

  renderCurrentTab();
  if (window.lucide) window.lucide.createIcons();
}

function renderCurrentTab() {
  if (state.activeTab === 'gallery') renderGallery();
  else if (state.activeTab === 'admin') renderAdminTable();
}

function handleImageFiles(files) {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
  const maxDim = 1200;
  Array.from(files).forEach(file => {
    if (!allowed.includes(file.type)) {
      showToast(file.name + '은(는) 지원되지 않는 형식입니다.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
          else { w = Math.round((w * maxDim) / h); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const isCover = state.uploadedPhotos.length === 0;
        state.uploadedPhotos.push({
          url: canvas.toDataURL('image/jpeg', 0.85),
          caption: '',
          isCover,
          name: file.name
        });
        renderUploadedPhotos();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function renderUploadedPhotos() {
  const container = document.getElementById('uploadedPhotosList');
  if (!container) return;
  if (state.uploadedPhotos.length === 0) { container.innerHTML = ''; return; }

  let html = '<div class=""mb-2 text-sm font-semibold text-slate-700 flex items-center justify-between"">';
  html += '<span>첨부된 사진 (' + state.uploadedPhotos.length + '장) - 사진별 설명(캡션)을 입력해주세요</span>';
  html += '<span class=""text-xs text-blue-600 font-medium"">★ 대표 사진 지정 가능</span></div>';
  html += '<div class=""grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"">';

  state.uploadedPhotos.forEach((photo, idx) => {
    html += '<div class=""border rounded-xl p-3 bg-slate-50 relative ' + (photo.isCover ? 'ring-2 ring-blue-500 bg-blue-50/40' : '') + '"">';
    html += '<div class=""relative w-full h-40 bg-slate-200 rounded-lg overflow-hidden mb-2"">';
    html += '<img src=""' + photo.url + '"" class=""w-full h-full object-cover"">';
    html += '<button type=""button"" onclick=""setCoverPhoto(' + idx + ')"" class=""absolute top-2 left-2 px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 shadow ' + (photo.isCover ? 'bg-blue-600 text-white' : 'bg-white/90 text-slate-700 hover:bg-white') + '"">';
    html += '<i data-lucide=""' + (photo.isCover ? 'check-circle' : 'star') + '"" class=""w-3.5 h-3.5""></i> ' + (photo.isCover ? '대표 커버' : '대표 지정') + '</button>';
    html += '<button type=""button"" onclick=""removePhoto(' + idx + ')"" class=""absolute top-2 right-2 p-1.5 rounded-full bg-rose-600 text-white shadow hover:bg-rose-700""><i data-lucide=""trash-2"" class=""w-3.5 h-3.5""></i></button>';
    html += '</div>';
    html += '<label class=""block text-xs font-medium text-slate-600 mb-1"">사진 설명 (교지 캡션)</label>';
    html += '<input type=""text"" value=""' + escapeHtml(photo.caption || '') + '"" placeholder=""예: 활동 사진 설명"" oninput=""updatePhotoCaption(' + idx + ', this.value)"" class=""w-full text-xs px-2.5 py-1.5 border rounded-lg focus:ring-1 focus:ring-blue-500 bg-white outline-none"">';
    html += '</div>';
  });

  html += '</div>';
  container.innerHTML = html;
  if (window.lucide) window.lucide.createIcons();
}

window.setCoverPhoto = function(index) {
  state.uploadedPhotos.forEach((p, idx) => { p.isCover = (idx === index); });
  renderUploadedPhotos();
};

window.removePhoto = function(index) {
  state.uploadedPhotos.splice(index, 1);
  if (state.uploadedPhotos.length > 0 && !state.uploadedPhotos.some(p => p.isCover)) {
    state.uploadedPhotos[0].isCover = true;
  }
  renderUploadedPhotos();
};

window.updatePhotoCaption = function(index, caption) {
  if (state.uploadedPhotos[index]) {
    state.uploadedPhotos[index].caption = caption;
  }
};

function handleFormSubmit(e) {
  e.preventDefault();
  const title = document.getElementById('articleTitle').value.trim();
  const subtitle = document.getElementById('articleSubtitle').value.trim();
  const category = document.getElementById('articleCategory').value;
  const date = document.getElementById('articleDate').value.trim();
  const targetGrade = document.getElementById('targetGrade').value.trim();
  const authorName = document.getElementById('authorName').value.trim();
  const content = document.getElementById('articleContent').value.trim();
  const tagsInput = document.getElementById('articleTags').value.trim();

  if (!title) { showToast('프로그램 또는 동아리 제목을 입력해주세요.', 'warning'); document.getElementById('articleTitle').focus(); return; }
  if (!category) { showToast('카테고리를 선택해주세요.', 'warning'); document.getElementById('articleCategory').focus(); return; }
  if (!content) { showToast('교지에 수록할 활동 내용을 작성해주세요.', 'warning'); document.getElementById('articleContent').focus(); return; }

  const tags = tagsInput
    ? tagsInput.split(',').map(t => t.trim()).filter(t => t).map(t => t.startsWith('#') ? t : '#' + t)
    : ['#' + (CATEGORIES[category]?.name || '오현중')];

  let photos = [...state.uploadedPhotos];

  // 수정 모드인 경우
  if (state.editingArticleId) {
    const existingIndex = state.articles.findIndex(a => a.id === state.editingArticleId);
    if (existingIndex !== -1) {
      state.articles[existingIndex] = {
        ...state.articles[existingIndex],
        title,
        subtitle,
        category,
        categoryName: CATEGORIES[category]?.name || '기타',
        date: date || '2026학년도 연중',
        targetGrade: targetGrade || '해당 학생',
        authorName: authorName || '선생님',
        content,
        tags,
        photos,
        updatedAt: new Date().toISOString().split('T')[0]
      };
      saveArticles();
      showToast('✅ 원고가 성공적으로 수정되었습니다.', 'success');
    }
    cancelEdit();
  } else {
    // 신규 등록
    const newArticle = {
      id: 'ohyeon-2026-' + Date.now().toString().slice(-4),
      title,
      subtitle,
      category,
      categoryName: CATEGORIES[category]?.name || '기타',
      date: date || '2026학년도 연중',
      targetGrade: targetGrade || '해당 학생',
      authorName: authorName || '선생님',
      status: 'submitted',
      createdAt: new Date().toISOString().split('T')[0],
      content,
      tags,
      photos
    };

    state.articles.unshift(newArticle);
    saveArticles();
    resetForm();
    showToast('🎉 원고와 사진이 성공적으로 접수되었습니다!', 'success');
  }

  setTimeout(() => { switchTab('gallery'); }, 700);
}

function resetForm() {
  document.getElementById('magazineSubmitForm').reset();
  state.uploadedPhotos = [];
  renderUploadedPhotos();
  const charCountEl = document.getElementById('charCount');
  if (charCountEl) charCountEl.textContent = '0';
  state.editingArticleId = null;
  const editBanner = document.getElementById('editModeBanner');
  if (editBanner) editBanner.classList.add('hidden');
  const submitBtnText = document.getElementById('submitBtnText');
  if (submitBtnText) submitBtnText.textContent = '원고 및 사진 접수하기';
}

window.startEditArticle = function(articleId) {
  closeModal();
  const article = state.articles.find(a => a.id === articleId);
  if (!article) return;

  state.editingArticleId = articleId;
  switchTab('submit');

  document.getElementById('articleTitle').value = article.title || '';
  document.getElementById('articleSubtitle').value = article.subtitle || '';
  document.getElementById('articleCategory').value = article.category || '';
  document.getElementById('articleDate').value = article.date || '';
  document.getElementById('targetGrade').value = article.targetGrade || '';
  document.getElementById('authorName').value = article.authorName || '';
  document.getElementById('articleContent').value = article.content || '';
  document.getElementById('articleTags').value = (article.tags || []).join(', ');

  const charCountEl = document.getElementById('charCount');
  if (charCountEl) charCountEl.textContent = (article.content || '').length;

  state.uploadedPhotos = (article.photos || []).map(p => ({ ...p }));
  renderUploadedPhotos();

  const editBanner = document.getElementById('editModeBanner');
  if (editBanner) {
    editBanner.classList.remove('hidden');
    const editIdEl = document.getElementById('editArticleIdText');
    if (editIdEl) editIdEl.textContent = article.title;
  }

  const submitBtnText = document.getElementById('submitBtnText');
  if (submitBtnText) submitBtnText.textContent = '원고 수정 완료 (저장)';

  window.scrollTo({ top: 0, behavior: 'smooth' });
  showToast('✏️ 원고 수정 모드로 전환되었습니다.', 'info');
};

function cancelEdit() {
  resetForm();
  showToast('원고 수정이 취소되었습니다.', 'info');
}
function renderGallery() {
  const container = document.getElementById('galleryCardsContainer');
  const countEl = document.getElementById('galleryCount');
  if (!container) return;

  let filtered = state.articles;
  if (state.filterCategory !== 'all') filtered = filtered.filter(a => a.category === state.filterCategory);
  if (state.searchQuery) {
    filtered = filtered.filter(a =>
      a.title.toLowerCase().includes(state.searchQuery) ||
      (a.subtitle && a.subtitle.toLowerCase().includes(state.searchQuery)) ||
      a.content.toLowerCase().includes(state.searchQuery) ||
      a.authorName.toLowerCase().includes(state.searchQuery) ||
      (a.tags && a.tags.some(t => t.toLowerCase().includes(state.searchQuery)))
    );
  }

  if (countEl) countEl.textContent = '총 ' + filtered.length + '건의 접수 원고';

  if (filtered.length === 0) {
    container.innerHTML = '<div class=""col-span-full py-16 text-center text-slate-500 bg-white rounded-3xl border border-dashed border-slate-300"">' +
      '<i data-lucide=""folder-open"" class=""w-12 h-12 mx-auto text-slate-300 mb-3""></i>' +
      '<p class=""text-lg font-bold text-slate-700"">접수된 교지 원고가 없습니다</p>' +
      '<p class=""text-xs sm:text-sm text-slate-400 mt-1"">첫 번째 동아리 또는 교육활동 원고를 등록해 보세요.</p>' +
      '<button onclick=""switchTab(\'submit\')"" class=""mt-4 inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-xs sm:text-sm font-bold shadow-md transition"">' +
      '<i data-lucide=""plus-circle"" class=""w-4 h-4""></i> 새 원고 등록하기</button></div>';
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  let html = '';
  filtered.forEach(article => {
    const coverPhoto = article.photos.find(p => p.isCover) || article.photos[0] || {};
    const cat = CATEGORIES[article.category] || { name: '기타', badgeClass: 'badge-club' };
    const status = STATUS_LABELS[article.status] || { name: '접수완료', class: 'status-submitted' };

    html += '<article class=""bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-xl transition-all duration-300 flex flex-col group cursor-pointer"" onclick=""openArticleModal(\'' + article.id + '\')"">';
    
    // 사진 영역
    if (coverPhoto.url) {
      html += '<div class=""relative w-full h-48 bg-slate-100 overflow-hidden"">';
      html += '<img src=""' + coverPhoto.url + '"" alt=""' + escapeHtml(article.title) + '"" class=""w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"">';
      html += '<div class=""absolute top-3 left-3 flex gap-1.5""><span class=""px-2.5 py-1 rounded-full text-xs font-bold ' + cat.badgeClass + ' shadow-sm"">' + cat.name + '</span></div>';
      html += '<div class=""absolute top-3 right-3""><span class=""px-2.5 py-0.5 rounded-full text-xs ' + status.class + ' shadow-sm"">' + status.name + '</span></div>';
      if (article.photos.length > 1) {
        html += '<span class=""absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-black/60 text-white text-xs font-medium backdrop-blur-sm flex items-center gap-1""><i data-lucide=""image"" class=""w-3 h-3""></i> ' + article.photos.length + '</span>';
      }
      html += '</div>';
    } else {
      html += '<div class=""p-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between"">';
      html += '<span class=""px-2.5 py-1 rounded-full text-xs font-bold ' + cat.badgeClass + '"">' + cat.name + '</span>';
      html += '<span class=""px-2.5 py-0.5 rounded-full text-xs ' + status.class + '"">' + status.name + '</span>';
      html += '</div>';
    }

    html += '<div class=""p-5 flex-1 flex flex-col justify-between"">';
    html += '<div>';
    html += '<div class=""flex items-center gap-2 text-xs text-slate-500 mb-2""><span class=""flex items-center gap-1""><i data-lucide=""calendar"" class=""w-3.5 h-3.5""></i> ' + escapeHtml(article.date) + '</span><span>·</span><span>작성: ' + escapeHtml(article.authorName) + '</span></div>';
    html += '<h3 class=""text-base sm:text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2 mb-1"">' + escapeHtml(article.title) + '</h3>';
    if (article.subtitle) {
      html += '<p class=""text-xs text-slate-500 font-medium line-clamp-1 mb-2"">' + escapeHtml(article.subtitle) + '</p>';
    }
    html += '<p class=""text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed mb-4"">' + escapeHtml(article.content) + '</p>';
    html += '</div>';

    html += '<div>';
    if (article.tags && article.tags.length > 0) {
      html += '<div class=""flex flex-wrap gap-1 mb-3"">';
      article.tags.slice(0, 3).forEach(t => { html += '<span class=""text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md font-normal"">' + escapeHtml(t) + '</span>'; });
      if (article.tags.length > 3) html += '<span class=""text-xs text-slate-400 self-center"">+' + (article.tags.length - 3) + '</span>';
      html += '</div>';
    }
    html += '<div class=""pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500"">';
    html += '<span>대상: ' + escapeHtml(article.targetGrade) + '</span>';
    html += '<span class=""text-blue-600 font-semibold flex items-center gap-0.5 group-hover:translate-x-1 transition-transform"">상세보기 / 수정 <i data-lucide=""chevron-right"" class=""w-3.5 h-3.5""></i></span>';
    html += '</div></div></div></article>';
  });

  container.innerHTML = html;
  if (window.lucide) window.lucide.createIcons();
}

window.openArticleModal = function(articleId) {
  const article = state.articles.find(a => a.id === articleId);
  if (!article) return;
  state.selectedArticleForModal = article;

  const modal = document.getElementById('articleModal');
  const modalContent = document.getElementById('articleModalBody');
  const cat = CATEGORIES[article.category] || { name: '기타', badgeClass: 'badge-club' };
  const status = STATUS_LABELS[article.status] || { name: '접수완료', class: 'status-submitted' };

  let html = '<div class=""p-6 sm:p-8 max-w-4xl mx-auto"">';
  html += '<div class=""flex flex-wrap items-center justify-between gap-3 mb-4"">';
  html += '<div class=""flex items-center gap-2""><span class=""px-3 py-1 rounded-full text-xs font-semibold ' + cat.badgeClass + '"">' + cat.name + '</span>';
  html += '<span class=""px-3 py-1 rounded-full text-xs ' + status.class + '"">' + status.name + '</span></div>';
  html += '<div class=""text-xs text-slate-400 flex items-center gap-3""><span>접수일: ' + article.createdAt + '</span><span>원고 ID: ' + article.id + '</span></div>';
  html += '</div>';

  html += '<h2 class=""text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight mb-2"">' + escapeHtml(article.title) + '</h2>';
  if (article.subtitle) html += '<p class=""text-base text-slate-600 font-medium mb-6"">' + escapeHtml(article.subtitle) + '</p>';

  html += '<div class=""grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 mb-6 text-xs text-slate-700"">';
  html += '<div><span class=""text-slate-400 block mb-0.5"">활동 기간/일시</span><span class=""font-bold text-slate-900"">' + escapeHtml(article.date) + '</span></div>';
  html += '<div><span class=""text-slate-400 block mb-0.5"">참여 대상/학년</span><span class=""font-bold text-slate-900"">' + escapeHtml(article.targetGrade) + '</span></div>';
  html += '<div><span class=""text-slate-400 block mb-0.5"">작성자 (성명)</span><span class=""font-bold text-slate-900"">' + escapeHtml(article.authorName) + '</span></div>';
  html += '</div>';

  if (article.photos && article.photos.length > 0) {
    html += '<div class=""mb-8""><h4 class=""text-sm font-bold text-slate-900 mb-3 flex items-center gap-1.5""><i data-lucide=""camera"" class=""w-4 h-4 text-blue-600""></i> 활동 기록 사진 (' + article.photos.length + '장)</h4>';
    html += '<div class=""grid grid-cols-1 ' + (article.photos.length > 1 ? 'sm:grid-cols-2' : '') + ' gap-4"">';
    article.photos.forEach(p => {
      html += '<div class=""rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 flex flex-col"">';
      html += '<img src=""' + p.url + '"" class=""w-full h-64 object-cover"">';
      if (p.caption) html += '<div class=""p-2.5 bg-slate-50 text-xs text-slate-600 border-t border-slate-200 flex items-start gap-1.5""><i data-lucide=""info"" class=""w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5""></i><span>' + escapeHtml(p.caption) + '</span></div>';
      html += '</div>';
    });
    html += '</div></div>';
  }

  html += '<div class=""mb-6""><h4 class=""text-sm font-bold text-slate-900 mb-2"">활동 내용</h4>';
  html += '<div class=""prose prose-slate max-w-none text-slate-800 leading-relaxed text-sm sm:text-base whitespace-pre-line p-4 bg-slate-50/70 rounded-2xl border border-slate-100"">' + escapeHtml(article.content) + '</div></div>';

  if (article.tags && article.tags.length > 0) {
    html += '<div class=""flex flex-wrap gap-1.5 pt-2 mb-6"">';
    article.tags.forEach(t => { html += '<span class=""text-xs px-2.5 py-1 bg-blue-50 text-blue-700 font-medium rounded-full"">' + escapeHtml(t) + '</span>'; });
    html += '</div>';
  }

  // 액션 버튼: 수정 / 삭제 / 닫기
  html += '<div class=""flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200"">';
  html += '<div class=""flex items-center gap-2"">';
  html += '<button onclick=""startEditArticle(\'' + article.id + '\')"" class=""px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow""><i data-lucide=""edit-3"" class=""w-4 h-4""></i> 원고 수정하기</button>';
  html += '<button onclick=""deleteArticle(\'' + article.id + '\')"" class=""px-3.5 py-2.5 text-rose-600 hover:bg-rose-50 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1 transition""><i data-lucide=""trash-2"" class=""w-4 h-4""></i> 원고 삭제</button>';
  html += '</div>';
  html += '<button onclick=""closeModal()"" class=""px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs sm:text-sm font-semibold"">닫기</button>';
  html += '</div></div>';

  modalContent.innerHTML = html;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  if (window.lucide) window.lucide.createIcons();
};

function closeModal() {
  const modal = document.getElementById('articleModal');
  if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
}

window.deleteArticle = function(articleId) {
  if (!confirm('정말로 이 원고를 삭제하시겠습니까? (삭제 후 복구할 수 없습니다)')) return;
  state.articles = state.articles.filter(a => a.id !== articleId);
  saveArticles();
  closeModal();
  renderCurrentTab();
  showToast('원고가 삭제되었습니다.', 'info');
};

function renderAdminTable() {
  const tbody = document.getElementById('adminTableBody');
  if (!tbody) return;
  if (state.articles.length === 0) {
    tbody.innerHTML = '<tr><td colspan=""7"" class=""py-12 text-center text-slate-400 font-medium"">접수된 원고가 없습니다.</td></tr>';
    return;
  }

  let html = '';
  state.articles.forEach((article, idx) => {
    const cat = CATEGORIES[article.category] || { name: '기타', badgeClass: 'badge-club' };
    const coverPhoto = article.photos.find(p => p.isCover) || article.photos[0] || {};

    html += '<tr class=""border-b border-slate-100 hover:bg-slate-50/70 transition-colors"">';
    html += '<td class=""px-4 py-3 text-xs font-mono text-slate-500"">' + (idx + 1) + '</td>';
    html += '<td class=""px-4 py-3""><div class=""flex items-center gap-3"">';
    if (coverPhoto.url) {
      html += '<img src=""' + coverPhoto.url + '"" class=""w-12 h-10 object-cover rounded-lg border border-slate-200"">';
    } else {
      html += '<div class=""w-12 h-10 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 text-xs font-bold"">무사진</div>';
    }
    html += '<div><div class=""font-bold text-sm text-slate-900 hover:text-blue-600 cursor-pointer"" onclick=""openArticleModal(\'' + article.id + '\')"">' + escapeHtml(article.title) + '</div>';
    html += '<div class=""text-xs text-slate-400 flex items-center gap-2 mt-0.5""><span>사진 ' + article.photos.length + '장</span><span>·</span><span>' + escapeHtml(article.targetGrade) + '</span></div></div></div></td>';
    html += '<td class=""px-4 py-3""><span class=""px-2.5 py-1 rounded-full text-xs font-semibold ' + cat.badgeClass + '"">' + cat.name + '</span></td>';
    html += '<td class=""px-4 py-3 text-xs font-bold text-slate-800"">' + escapeHtml(article.authorName) + '</td>';
    html += '<td class=""px-4 py-3 text-xs text-slate-500 font-mono"">' + article.createdAt + '</td>';
    html += '<td class=""px-4 py-3""><select onchange=""updateArticleStatus(\'' + article.id + '\', this.value)"" class=""text-xs font-bold px-2 py-1 rounded-lg border focus:ring-1 focus:ring-blue-500 bg-white"">';
    html += '<option value=""submitted"" ' + (article.status === 'submitted' ? 'selected' : '') + '>접수완료</option>';
    html += '<option value=""reviewing"" ' + (article.status === 'reviewing' ? 'selected' : '') + '>검토중</option>';
    html += '<option value=""confirmed"" ' + (article.status === 'confirmed' ? 'selected' : '') + '>수록확정</option>';
    html += '<option value=""revision"" ' + (article.status === 'revision' ? 'selected' : '') + '>보완요청</option>';
    html += '</select></td>';
    html += '<td class=""px-4 py-3 text-xs text-right space-x-1"">';
    html += '<button onclick=""startEditArticle(\'' + article.id + '\')"" title=""원고 수정"" class=""p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition""><i data-lucide=""edit-3"" class=""w-4 h-4""></i></button>';
    html += '<button onclick=""openArticleModal(\'' + article.id + '\')"" title=""상세보기"" class=""p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition""><i data-lucide=""eye"" class=""w-4 h-4""></i></button>';
    html += '<button onclick=""deleteArticle(\'' + article.id + '\')"" title=""삭제"" class=""p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition""><i data-lucide=""trash-2"" class=""w-4 h-4""></i></button>';
    html += '</td></tr>';
  });

  tbody.innerHTML = html;
  if (window.lucide) window.lucide.createIcons();
}

window.updateArticleStatus = function(articleId, newStatus) {
  const article = state.articles.find(a => a.id === articleId);
  if (article) {
    article.status = newStatus;
    saveArticles();
    showToast('원고 상태가 ' + (STATUS_LABELS[newStatus]?.name || newStatus) + '(으)로 변경되었습니다.', 'success');
  }
};

function updateStats() {
  const total = state.articles.length;
  const confirmed = state.articles.filter(a => a.status === 'confirmed').length;
  const clubCount = state.articles.filter(a => a.category === 'club').length;
  const curriculumCount = state.articles.filter(a => a.category === 'curriculum').length;

  const statTotal = document.getElementById('statTotalArticles');
  const statConfirmed = document.getElementById('statConfirmedArticles');
  const statClubs = document.getElementById('statClubs');
  const statCurriculum = document.getElementById('statCurriculum');

  if (statTotal) statTotal.textContent = total;
  if (statConfirmed) statConfirmed.textContent = confirmed;
  if (statClubs) statClubs.textContent = clubCount;
  if (statCurriculum) statCurriculum.textContent = curriculumCount;
}

window.exportToCsv = function() {
  if (state.articles.length === 0) { showToast('내보낼 원고 데이터가 없습니다.', 'warning'); return; }
  const headers = ['원고ID', '구분', '제목', '부제목', '활동기간', '대상학년_인원', '작성자성명', '수록상태', '사진수', '활동내용', '접수일'];
  const rows = state.articles.map(a => [
    '""' + a.id + '""', '""' + a.categoryName + '""',
    '""' + (a.title || '').replace(/""/g, '""""') + '""',
    '""' + (a.subtitle || '').replace(/""/g, '""""') + '""',
    '""' + (a.date || '') + '""',
    '""' + (a.targetGrade || '') + '""',
    '""' + (a.authorName || '') + '""',
    '""' + (STATUS_LABELS[a.status]?.name || a.status) + '""',
    '""' + a.photos.length + '""',
    '""' + (a.content || '').replace(/""/g, '""""') + '""',
    '""' + a.createdAt + '""'
  ]);
  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', '2026_오현중학교_교지원고목록_' + new Date().toISOString().split('T')[0] + '.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('📊 엑셀(CSV) 파일이 다운로드되었습니다.', 'success');
};

window.exportToJson = function() {
  const jsonStr = JSON.stringify(state.articles, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', '오현중_교지데이터_백업_' + new Date().toISOString().split('T')[0] + '.json');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('💾 JSON 백업 파일이 저장되었습니다.', 'success');
};

window.importFromJson = function(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      if (Array.isArray(imported)) {
        if (confirm('불러온 백업 파일에서 ' + imported.length + '건의 원고를 발견했습니다. 기존 목록에 복원하시겠습니까?')) {
          state.articles = imported;
          saveArticles();
          renderCurrentTab();
          showToast('✅ ' + imported.length + '건의 원고 데이터를 성공적으로 복원했습니다.', 'success');
        }
      } else { showToast('올바른 교지 백업 JSON 형식이 아닙니다.', 'error'); }
    } catch (err) { showToast('JSON 파싱 오류가 발생했습니다.', 'error'); }
  };
  reader.readAsText(file);
};

function showToast(message, type = 'info') {
  const toastContainer = document.getElementById('toastContainer');
  if (!toastContainer) return;
  const bgColors = { success: 'bg-emerald-600 text-white', error: 'bg-rose-600 text-white', warning: 'bg-amber-500 text-white', info: 'bg-blue-600 text-white' };
  const icons = { success: 'check-circle', error: 'alert-circle', warning: 'alert-triangle', info: 'info' };

  const toast = document.createElement('div');
  toast.className = (bgColors[type] || bgColors.info) + ' px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs sm:text-sm font-bold transition-all duration-300 transform translate-y-2 opacity-0 max-w-md pointer-events-auto';
  toast.innerHTML = '<i data-lucide=""' + (icons[type] || 'info') + '"" class=""w-4 h-4 shrink-0""></i><span>' + escapeHtml(message) + '</span>';
  toastContainer.appendChild(toast);
  if (window.lucide) window.lucide.createIcons();

  requestAnimationFrame(() => { toast.classList.remove('translate-y-2', 'opacity-0'); });
  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/""/g, '&quot;')
    .replace(/'/g, '&#039;');
}