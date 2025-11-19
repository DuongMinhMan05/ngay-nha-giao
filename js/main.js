(() => {
	const LS_KEY = 'wishes-20-11';
	const TEACHERS_LS = 'wishes-20-11-teachers';
	let wishes = [];
	let teachers = [];

	// helpers
	const qs = s => document.querySelector(s);
	const qsa = s => Array.from(document.querySelectorAll(s));
	const save = () => localStorage.setItem(LS_KEY, JSON.stringify(wishes));
	const load = () => {
		try { wishes = JSON.parse(localStorage.getItem(LS_KEY) || '[]') } catch(e){ wishes = [] }
	};

	// load teachers from localStorage (start empty if none) and populate datalists
	async function loadTeachers(){
		try {
			teachers = JSON.parse(localStorage.getItem(TEACHERS_LS) || '[]');
		} catch(e){
			teachers = [];
		}
		const dl = qs('#teachersList');
		const dlFilter = qs('#teachersFilterList');
		if(dl) dl.innerHTML = '';
		if(dlFilter) dlFilter.innerHTML = '';
		teachers.forEach(t => {
			const o = document.createElement('option'); o.value = t.name;
			dl && dl.appendChild(o);
			dlFilter && dlFilter.appendChild(o.cloneNode(true));
		});
	}

	function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8) }

	// small helper: pick a visual variant
	function pickVariant(){
		const n = Math.floor(Math.random() * 6) + 1; // 1..6
		return 'variant-' + n;
	}

	// pick a small emoji sticker per variant (visual flourish)
	function pickEmojiForVariant(variant){
		const map = {
			'variant-1':'🌸',
			'variant-2':'🎀',
			'variant-3':'🌾',
			'variant-4':'✨',
			'variant-5':'📮',
			'variant-6':'🎉'
		};
		return map[variant] || '💌';
	}

	// render
	function render(){
		const container = qs('#cardsContainer');
		container.innerHTML = '';
		const filter = qs('#filterTeacher').value;
		const sort = qs('#sortBy').value;
		let items = wishes.slice();
		if(filter) items = items.filter(i => {
			const name = (i.teacherName) ? i.teacherName : teacherName(i.teacherId);
			return name === filter;
		});
		items.sort((a,b) => sort === 'new' ? b.created - a.created : a.created - b.created);

		items.forEach(w => {
			// ensure each wish has a variant (for older records)
			if(!w.variant){ w.variant = pickVariant(); save(); }

			const variant = w.variant;
			const emoji = pickEmojiForVariant(variant);

			const card = document.createElement('article');
			card.className = `card ${variant}`;
			card.dataset.id = w.id;
			card.innerHTML = `
				<div class="seal" role="button" data-action="praise"><div class="s-text">Tri Ân<br/>20/11</div></div>
				<div class="corner">${escapeHtml((w.teacherName||teacherName(w.teacherId)).split(' ')[0])}</div>
				<div class="sticker">20/11</div>

				<div class="meta"><strong class="sender">${escapeHtml(w.name)}</strong><span>${escapeHtml(w.className)}</span></div>
				<div class="meta"><em class="teacher">${escapeHtml(w.teacherName || teacherName(w.teacherId))}</em><span class="ts">${new Date(w.created).toLocaleString()}</span></div>

				<div class="message">${escapeHtml(w.message)}</div>
				${w.image ? `<img class="thumb" src="${w.image}" alt="ảnh kèm" />` : ''}
				<div class="emoji">${emoji}</div>

				<div class="actions">
					<button class="small btn" data-action="download">Tải</button>
					<button class="small btn" data-action="share">Chia sẻ</button>
					<button class="small btn" data-action="delete">Xóa</button>
				</div>
			`;
			container.appendChild(card);
			if(w.recent) { card.classList.add('new'); delete w.recent; save(); }

			// event handling for card buttons
			card.addEventListener('click', (e) => {
				const act = e.target.closest('[data-action]')?.dataset?.action;
				if(!act) return;
				if(act === 'download') exportCardAsPng(w.id);
				if(act === 'share') createShareLink(w.id);
				if(act === 'delete') adminDelete(w.id);
				if(act === 'praise'){
					// simple feedback: mark praised and small confetti
					w.praised = true;
					save();
					confettiBurst();
					// subtle visual: add a class to card briefly
					card.classList.add('praised');
					setTimeout(()=> card.classList.remove('praised'), 1200);
				}
			});
		});
	}

	// escape
	function escapeHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') }

	function teacherName(id){ const t = teachers.find(x=>x.id===id); return t ? t.name : id }

	// Helper: read file as dataURL
	function readFileAsDataURL(file){
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(reader.result);
			reader.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
			reader.readAsDataURL(file);
		});
	}

	// add wish
	async function handleSubmit(e){
		e.preventDefault();
		const name = qs('#name').value.trim();
		const className = qs('#class').value.trim();
		const teacherInput = qs('#teacher').value.trim();

		// try to match entered name to known teacher; if not exist, create and persist it
		let matched = teachers.find(t => t.name === teacherInput);
		if(!matched && teacherInput){
			const newId = 't' + Date.now().toString(36).slice(0,6);
			matched = { id: newId, name: teacherInput };
			teachers.push(matched);
			try { localStorage.setItem(TEACHERS_LS, JSON.stringify(teachers)); } catch(e){}
			const dl = qs('#teachersList'), dlFilter = qs('#teachersFilterList');
			if(dl){ const o = document.createElement('option'); o.value = teacherInput; dl.appendChild(o); }
			if(dlFilter){ const o2 = document.createElement('option'); o2.value = teacherInput; dlFilter.appendChild(o2); }
		}
		const teacherId = matched ? matched.id : null;
		const message = qs('#message').value.trim();
		if(!name || !className || !teacherId || !message) return alert('Vui lòng điền đủ thông tin.');

		let imageData = null;
		const file = qs('#image').files[0];
		if(file){
			try {
				imageData = await readFileAsDataURL(file);
			} catch(err){
				console.error('Lỗi khi đọc file ảnh:', err);
				alert('Không thể tải ảnh. Vui lòng thử lại.');
				return;
			}
		}

		// choose a visual variant for this new wish
		const variant = pickVariant();

		const item = { 
			id: uid(), 
			name, 
			className, 
			teacherId, 
			teacherName: teacherInput, 
			message, 
			image: imageData, 
			created: Date.now(), 
			likes: 0, 
			recent: true, 
			variant 
		};
		wishes.push(item);
		save();
		render();
		qs('#wishForm').reset();
		confettiBurst();
	}

	// confetti
	function confettiBurst(){
		if (window.confetti) {
			confetti({
				particleCount: 120,
				spread: 70,
				origin: { y: 0.3 }
			});
		}
	}

	// download all JSON
	function downloadJson(){
		const data = JSON.stringify(wishes, null, 2);
		const blob = new Blob([data], {type:'application/json'});
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url; a.download = 'wishes-20-11.json'; document.body.appendChild(a); a.click(); a.remove();
		URL.revokeObjectURL(url);
	}

	// helper: enable export-mode, wait one paint, run capture, then disable
	async function withExportMode(action){
		document.body.classList.add('export-mode');
		// wait a frame for styles to apply
		await new Promise(r => requestAnimationFrame(r));
		try {
			return await action();
		} finally {
			// small delay to ensure canvas generation complete before restoring (safety)
			document.body.classList.remove('export-mode');
		}
	}

	// helper: determine scale dynamically based on devicePixelRatio
	function pickScale(){
		return Math.max(2, Math.min(4, window.devicePixelRatio || 2)); // clamp scale between 2 and 4
	}

	// export card as PNG (hide actions during capture)
	async function exportCardAsPng(id){
		const el = qs(`.card[data-id="${id}"]`);
		if(!el) return;
		await withExportMode(async () => {
			const canvas = await html2canvas(el, { scale: pickScale(), useCORS: true });
			const data = canvas.toDataURL('image/png');
			downloadDataUrl(data, `wish-${id}.png`);
		});
	}

	// export all cards as PNG (capture container) — hide actions during capture
	async function exportAllAsPng(){
		const el = qs('#cardsContainer');
		if(!el) return;
		await withExportMode(async () => {
			const canvas = await html2canvas(el, { scale: pickScale(), useCORS: true });
			downloadDataUrl(canvas.toDataURL('image/png'), 'wishes-20-11.png');
		});
	}

	// export all as PDF — hide actions during capture
	async function exportAllAsPdf(){
		const { jsPDF } = window.jspdf || {};
		if(!jsPDF){ alert('PDF lib chưa sẵn sàng'); return; }
		const el = qs('#cardsContainer');
		if(!el) return;
		await withExportMode(async () => {
			const canvas = await html2canvas(el, { scale: pickScale(), useCORS: true });
			const img = canvas.toDataURL('image/png');
			const pdf = new jsPDF('p', 'mm', 'a4');
			const pageWidth = pdf.internal.pageSize.getWidth();
			const pageHeight = pdf.internal.pageSize.getHeight();
			const ratio = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
			pdf.addImage(img, 'PNG', 0, 0, canvas.width * ratio, canvas.height * ratio);
			pdf.save('wishes-20-11.pdf');
		});
	}

	function downloadDataUrl(dataUrl, filename){
		const a = document.createElement('a');
		a.href = dataUrl; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
	}

	// share link for single item (encoded id in hash)
	function createShareLink(id){
		const url = new URL(location.href);
		url.hash = 'wish=' + id;
		navigator.clipboard?.writeText(url.toString()).then(()=> alert('Link đã copy vào clipboard'));
		// also show QR
		generateQRCode(url.toString());
	}

	function generateQRCode(text){
		const container = qs('#qrContainer');
		container.innerHTML = '';
		new QRCode(container, { text, width:90, height:90 });
	}

	// admin delete with password prompt (simple)
	function adminDelete(id){
		const pwd = prompt('Nhập mật khẩu admin để xóa:');
		if(pwd !== 'admin') return alert('Mật khẩu sai hoặc hủy.');
		wishes = wishes.filter(w=>w.id !== id);
		save(); render();
	}

	// helpers for URL share open: if hash has wish id, highlight
	function handleHash(){
		const h = location.hash;
		if(!h) return;
		const m = h.match(/wish=([^&]+)/);
		if(m){
			const id = m[1];
			const card = document.querySelector(`.card[data-id="${id}"]`);
			if(card){
				card.scrollIntoView({behavior:'smooth', block:'center'});
				card.classList.add('new');
				setTimeout(()=> card.classList.remove('new'), 1500);
			}
		}
	}

	// events
	function initEvents(){
		qs('#wishForm').addEventListener('submit', handleSubmit);
		qs('#downloadJson').addEventListener('click', downloadJson);
		qs('#exportAllPng').addEventListener('click', exportAllAsPng);
		qs('#exportAllPdf').addEventListener('click', exportAllAsPdf);
		qs('#filterTeacher').addEventListener('change', render);
		qs('#sortBy').addEventListener('change', render);
		qs('#themeSwitch').addEventListener('change', (e) => {
			const t = e.target.value;
			document.body.classList.remove('theme-light','theme-tribute','theme-brown');
			if(t === 'light') document.body.classList.add('theme-light');
			if(t === 'tribute') document.body.classList.add('theme-tribute');
			if(t === 'brown') document.body.classList.add('theme-brown');
		});
		qs('#shareLink').addEventListener('click', () => {
			const url = new URL(location.href); url.hash = ''; navigator.clipboard?.writeText(url.toString()).then(()=> alert('Link lớp đã copy'));
			generateQRCode(url.toString());
		});
		qs('#adminBtn').addEventListener('click', () => {
			const pw = prompt('Nhập mật khẩu admin:');
			if(pw === 'admin') { alert('Chế độ admin kích hoạt. Click "Xóa" trên từng thẻ để xóa.'); }
			else alert('Mật khẩu sai.');
		});
		window.addEventListener('hashchange', handleHash);
	}

	// Ensure app initializes with localStorage data
	(async function init(){
		await loadTeachers();
		load();
		render();
		initEvents();
		handleHash();
	})();
})();