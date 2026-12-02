const DB_KEY = "secure_platform_v4";
const ADMIN_PIN = "9999";
const CURRENT_DEVICE_ID = "DEV-" + (navigator.userAgent.slice(0, 14).replace(/\W+/g, "") || "MOBILE");

function generateRandomPin() {
    return String(Math.floor(100000 + Math.random() * 900000));
}

function generateCustomWaCode() {
    return "WA-" + String(Math.floor(1000 + Math.random() * 9000));
}

const INITIAL_DB = {
    globalLock: false,
    users: {
        user1: {
            id: "user1",
            name: "حساب المستخدم الأول",
            bio: "صفحة شخصية مخصصة تحتوي على الروابط والصور وحسابات التواصل.",
            avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=300&auto=format&fit=crop&q=80",
            pin: generateRandomPin(),
            isInitialRandomPin: true,
            lockedByAdmin: false,
            trustedDevices: [CURRENT_DEVICE_ID],
            pendingDevice: null,
            whatsapp: "",
            customLinks: [
                { label: "فيسبوك", url: "https://facebook.com" },
                { label: "إنستجرام", url: "https://instagram.com" }
            ],
            gallery: [
                "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=400&auto=format&fit=crop&q=80"
            ]
        }
    }
};

function loadDB() {
    try {
        const raw = localStorage.getItem(DB_KEY);
        if (!raw) return JSON.parse(JSON.stringify(INITIAL_DB));
        return JSON.parse(raw);
    } catch (e) {
        return JSON.parse(JSON.stringify(INITIAL_DB));
    }
}

function saveDB() {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
}

let db = loadDB();
let activeUserId = Object.keys(db.users)[0] || null;

// حالة مؤقتة أثناء التعديل
let draftLinks = [];
let draftGallery = [];
let originalWhatsapp = "";
let currentWaVerifyCode = "";

function notify(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.style.display = "block";
    setTimeout(() => { el.style.display = "none"; }, 2800);
}

function switchView(view) {
    document.getElementById("profileView").classList.toggle("hidden", view !== "profile");
    document.getElementById("adminView").classList.toggle("hidden", view !== "admin");
    if (view === "admin") renderAdminPanel();
    else renderProfile();
}

function renderGlobalLockBanner() {
    const banner = document.getElementById("globalLockBanner");
    banner.classList.toggle("hidden", !db.globalLock);

    const btnText = document.getElementById("globalLockBtnText");
    if (btnText) {
        btnText.textContent = db.globalLock
            ? "إلغاء القفل العام (فتح المواقع للمستخدمين)"
            : "قفل الموقع بالكامل عند جميع المستخدمين";
    }
}

function renderUserSwitcher() {
    const sel = document.getElementById("userSelect");
    sel.innerHTML = "";
    const list = Object.values(db.users);
    if (!list.length) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "لا توجد حسابات بعد";
        sel.appendChild(opt);
        return;
    }
    if (!db.users[activeUserId]) {
        activeUserId = list[0].id;
    }
    list.forEach(u => {
        const opt = document.createElement("option");
        opt.value = u.id;
        opt.textContent = u.name + (u.lockedByAdmin ? " (مقفول)" : "");
        if (u.id === activeUserId) opt.selected = true;
        sel.appendChild(opt);
    });
}

function selectUserProfile(id) {
    activeUserId = id;
    renderProfile();
}

function formatWhatsappHref(val) {
    const clean = (val || "").trim();
    if (!clean) return "";
    if (clean.startsWith("http://") || clean.startsWith("https://")) return clean;
    const digits = clean.replace(/\D+/g, "");
    if (!digits) return "";
    const normalized = digits.startsWith("0") ? "20" + digits.slice(1) : digits;
    return "https://wa.me/" + normalized;
}

function renderProfile() {
    renderGlobalLockBanner();
    renderUserSwitcher();

    const u = db.users[activeUserId];
    if (!u) {
        document.getElementById("pName").textContent = "لا يوجد حساب محدد";
        document.getElementById("pBio").textContent = "يمكن للأدمن إنشاء حسابات جديدة من لوحة التحكم.";
        document.getElementById("pSocials").innerHTML = "";
        document.getElementById("pGallery").innerHTML = "";
        document.getElementById("approvalBox").classList.add("hidden");
        return;
    }

    document.getElementById("pAvatar").src = u.avatar || "";
    document.getElementById("pName").textContent = u.name;
    document.getElementById("pBio").textContent = u.bio;

    const socEl = document.getElementById("pSocials");
    socEl.innerHTML = "";

    const waHref = formatWhatsappHref(u.whatsapp);
    if (waHref) {
        const waBtn = document.createElement("a");
        waBtn.href = waHref;
        waBtn.target = "_blank";
        waBtn.rel = "noopener";
        waBtn.className = "soc-link";
        waBtn.innerHTML = `<i class="fa-brands fa-whatsapp"></i><span>واتساب</span>`;
        socEl.appendChild(waBtn);
    }

    (u.customLinks || []).forEach(item => {
        if (!item.url) return;
        const a = document.createElement("a");
        a.href = item.url;
        a.target = "_blank";
        a.rel = "noopener";
        a.className = "soc-link";
        a.innerHTML = `<i class="fa-solid fa-link"></i><span>${item.label || "رابط"}</span>`;
        socEl.appendChild(a);
    });

    const galEl = document.getElementById("pGallery");
    galEl.innerHTML = "";
    (u.gallery || []).forEach(imgUrl => {
        const img = document.createElement("img");
        img.src = imgUrl;
        img.alt = "صورة";
        galEl.appendChild(img);
    });

    const appBox = document.getElementById("approvalBox");
    if (u.pendingDevice) {
        appBox.classList.remove("hidden");
        document.getElementById("approvalDetails").textContent =
            "جهاز برمز (" + u.pendingDevice + ") يطلب فتح الحساب. اضغط تأكيد فقط إذا كان جهازك.";
    } else {
        appBox.classList.add("hidden");
    }
}

function openEditAuthModal() {
    const u = db.users[activeUserId];
    if (!u) {
        notify("اختر حساباً أولاً.");
        return;
    }
    if (db.globalLock || u.lockedByAdmin) {
        notify("الحساب أو الموقع مقفول حالياً من الإدارة.");
        return;
    }

    if (!u.trustedDevices.includes(CURRENT_DEVICE_ID)) {
        u.pendingDevice = CURRENT_DEVICE_ID;
        saveDB();
        renderProfile();
        notify("تم إرسال تنبيه للمستخدم الأساسي لتأكيد الجهاز أولاً!");
        return;
    }

    const modalDesc = document.getElementById("editAuthDesc");
    if (u.isInitialRandomPin) {
        modalDesc.innerHTML =
            "رمز الدخول العشوائي الأول لحسابك هو: <b style='color:#fde68a; font-size:1.05rem;'>" + u.pin +
            "</b><br>اكتبه للدخول، وبعدها يمكنك تغييره إلى رمز خاص بك.";
    } else {
        modalDesc.textContent = "لا يمكن فتح قائمة التعديل إلا بعد كتابة الرمز السري الصحيح وتأكيد الجهاز.";
    }

    document.getElementById("editPinInput").value = "";
    document.getElementById("editPinErr").style.display = "none";
    document.getElementById("editAuthModal").classList.add("open");
}

function approvePendingDevice() {
    const u = db.users[activeUserId];
    if (!u || !u.pendingDevice) return;
    if (!u.trustedDevices.includes(u.pendingDevice)) {
        u.trustedDevices.push(u.pendingDevice);
    }
    u.pendingDevice = null;
    saveDB();
    renderProfile();
    notify("تم تأكيد الجهاز بنجاح! يمكنك الآن إدخال الرمز والتعديل.");
}

function rejectPendingDevice() {
    const u = db.users[activeUserId];
    if (!u) return;
    u.pendingDevice = null;
    u.lockedByAdmin = true;
    saveDB();
    renderProfile();
    notify("تم رفض الدخول وقفل الحساب فوراً لحمايته!");
}

function verifyEditPin() {
    const u = db.users[activeUserId];
    const pin = (document.getElementById("editPinInput").value || "").trim();
    if (pin === u.pin) {
        u.isInitialRandomPin = false;
        saveDB();
        closeModal("editAuthModal");
        openEditDrawer(u);
    } else {
        document.getElementById("editPinErr").style.display = "block";
    }
}

function openEditDrawer(u) {
    document.getElementById("edName").value = u.name;
    document.getElementById("edBio").value = u.bio;
    document.getElementById("edAvatar").value = u.avatar || "";
    document.getElementById("edAvatarFile").value = "";

    originalWhatsapp = u.whatsapp || "";
    document.getElementById("edWa").value = originalWhatsapp;
    document.getElementById("edWaConfirmCode").value = "";
    document.getElementById("waCodeErr").style.display = "none";
    document.getElementById("waVerifyArea").classList.add("hidden");
    currentWaVerifyCode = generateCustomWaCode();
    document.getElementById("waGeneratedCode").textContent = currentWaVerifyCode;

    draftLinks = JSON.parse(JSON.stringify(u.customLinks || []));
    renderLinksEditor();

    draftGallery = JSON.parse(JSON.stringify(u.gallery || []));
    renderGalleryEditor();

    document.getElementById("newLinkLabel").value = "";
    document.getElementById("newLinkUrl").value = "";
    document.getElementById("edGalleryUrl").value = "";
    document.getElementById("edGalleryFile").value = "";
    document.getElementById("edNewPin").value = "";

    document.getElementById("editDrawerModal").classList.add("open");
}

function refreshWhatsappCode() {
    currentWaVerifyCode = generateCustomWaCode();
    document.getElementById("waGeneratedCode").textContent = currentWaVerifyCode;
    document.getElementById("edWaConfirmCode").value = "";
    document.getElementById("waCodeErr").style.display = "none";
}

function onWhatsappInputChange() {
    const cur = (document.getElementById("edWa").value || "").trim();
    const verifyArea = document.getElementById("waVerifyArea");
    if (cur && cur !== originalWhatsapp) {
        verifyArea.classList.remove("hidden");
    } else {
        verifyArea.classList.add("hidden");
        document.getElementById("waCodeErr").style.display = "none";
    }
}

function readImageAsDataUrl(fileInput, callback) {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (e) {
        callback(e.target.result);
    };
    reader.readAsDataURL(file);
}

function handleAvatarFile(input) {
    readImageAsDataUrl(input, function (dataUrl) {
        document.getElementById("edAvatar").value = dataUrl;
        notify("تم اختيار الصورة الشخصية من المعرض!");
    });
}

function addCustomLinkRow() {
    const label = (document.getElementById("newLinkLabel").value || "").trim();
    let url = (document.getElementById("newLinkUrl").value || "").trim();
    if (!label || !url) {
        notify("اكتب اسم الخانة والرابط معاً.");
        return;
    }
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
        url = "https://" + url;
    }
    draftLinks.push({ label: label, url: url });
    document.getElementById("newLinkLabel").value = "";
    document.getElementById("newLinkUrl").value = "";
    renderLinksEditor();
}

function removeDraftLink(index) {
    draftLinks.splice(index, 1);
    renderLinksEditor();
}

function renderLinksEditor() {
    const list = document.getElementById("linksEditorList");
    list.innerHTML = "";
    if (!draftLinks.length) {
        list.innerHTML = '<span style="font-size:0.78rem; color:#94a3b8;">لا توجد روابط مضافة بعد.</span>';
        return;
    }
    draftLinks.forEach((item, idx) => {
        const row = document.createElement("div");
        row.className = "link-chip-row";
        row.innerHTML = `
            <span><b>${item.label}</b> — ${item.url}</span>
            <button type="button" class="btn-danger btn-sm" onclick="removeDraftLink(${idx})">حذف</button>
        `;
        list.appendChild(row);
    });
}

function handleGalleryFile(input) {
    readImageAsDataUrl(input, function (dataUrl) {
        draftGallery.unshift(dataUrl);
        input.value = "";
        renderGalleryEditor();
        notify("تمت إضافة الصورة من المعرض!");
    });
}

function addGalleryUrlItem() {
    const url = (document.getElementById("edGalleryUrl").value || "").trim();
    if (!url) {
        notify("الصق رابط صورة أولاً.");
        return;
    }
    draftGallery.unshift(url);
    document.getElementById("edGalleryUrl").value = "";
    renderGalleryEditor();
}

function removeDraftGallery(index) {
    draftGallery.splice(index, 1);
    renderGalleryEditor();
}

function renderGalleryEditor() {
    const list = document.getElementById("galleryEditorList");
    list.innerHTML = "";
    draftGallery.forEach((src, idx) => {
        const item = document.createElement("div");
        item.className = "gallery-thumb-item";
        item.innerHTML = `
            <img src="${src}" alt="معرض">
            <button type="button" class="btn-danger-solid" onclick="removeDraftGallery(${idx})">×</button>
        `;
        list.appendChild(item);
    });
}

function saveUserChanges() {
    const u = db.users[activeUserId];
    if (!u) return;

    const newWa = (document.getElementById("edWa").value || "").trim();
    if (newWa && newWa !== originalWhatsapp) {
        const enteredCode = (document.getElementById("edWaConfirmCode").value || "").trim();
        if (enteredCode.toUpperCase() !== currentWaVerifyCode.toUpperCase()) {
            document.getElementById("waCodeErr").style.display = "block";
            notify("أدخل كود التحقق الخاص بالواتساب بشكل صحيح أولاً.");
            return;
        }
    }

    u.name = document.getElementById("edName").value.trim() || u.name;
    u.bio = document.getElementById("edBio").value.trim();
    u.avatar = document.getElementById("edAvatar").value.trim() || u.avatar;
    u.whatsapp = newWa;
    u.customLinks = draftLinks;
    u.gallery = draftGallery;

    const newPin = document.getElementById("edNewPin").value.trim();
    if (newPin) {
        u.pin = newPin;
        u.isInitialRandomPin = false;
        notify("تم حفظ بياناتك وتحديث رمزك السري بنجاح!");
    } else {
        notify("تم حفظ بياناتك بنجاح!");
    }

    saveDB();
    closeModal("editDrawerModal");
    renderProfile();
}

/* قسم الأدمن */
function openAdminLogin() {
    document.getElementById("adminPinInput").value = "";
    document.getElementById("adminPinErr").style.display = "none";
    document.getElementById("adminAuthModal").classList.add("open");
}

function verifyAdminPin() {
    const val = (document.getElementById("adminPinInput").value || "").trim();
    if (val === ADMIN_PIN) {
        closeModal("adminAuthModal");
        switchView("admin");
    } else {
        document.getElementById("adminPinErr").style.display = "block";
    }
}

function openCreateUserModal() {
    document.getElementById("newUserName").value = "";
    document.getElementById("newUserBio").value = "";
    document.getElementById("createUserModal").classList.add("open");
}

function createNewUser() {
    const nameInput = document.getElementById("newUserName").value.trim();
    const bioInput = document.getElementById("newUserBio").value.trim();
    const count = Object.keys(db.users).length + 1;
    const id = "user_" + Date.now();
    const randomPin = generateRandomPin();

    db.users[id] = {
        id: id,
        name: nameInput || ("مستخدم رقم " + count),
        bio: bioInput || "صفحة شخصية مخصصة تحتوي على روابطي وصوري وحساباتي.",
        avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80",
        pin: randomPin,
        isInitialRandomPin: true,
        lockedByAdmin: false,
        trustedDevices: [CURRENT_DEVICE_ID],
        pendingDevice: null,
        whatsapp: "",
        customLinks: [],
        gallery: []
    };

    activeUserId = id;
    saveDB();
    closeModal("createUserModal");
    renderAdminPanel();
    notify("تم إنشاء الحساب وولّد رمز أولي: " + randomPin);
}

function toggleGlobalLock() {
    db.globalLock = !db.globalLock;
    saveDB();
    renderGlobalLockBanner();
    notify(db.globalLock ? "تم قفل الموقع بالكامل لدى جميع المستخدمين!" : "تم فتح الموقع للمستخدمين.");
}

function toggleUserLock(userId) {
    const u = db.users[userId];
    if (!u) return;
    u.lockedByAdmin = !u.lockedByAdmin;
    saveDB();
    renderAdminPanel();
    notify(u.lockedByAdmin ? "تم قفل حساب " + u.name : "تم فك قفل حساب " + u.name);
}

function simulateIntrusionAlert(userId) {
    const u = db.users[userId];
    if (!u) return;
    u.pendingDevice = "INTRUDER-DEVICE-808";
    saveDB();
    notify("تم إرسال تنبيه محاولة دخول من جهاز غريب لحساب " + u.name);
}

function renderAdminPanel() {
    renderGlobalLockBanner();
    const list = document.getElementById("adminUsersList");
    list.innerHTML = "";

    Object.values(db.users).forEach(u => {
        const row = document.createElement("div");
        row.className = "admin-user-row";
        row.innerHTML = `
            <div class="user-meta">
                <strong>${u.name}</strong>
                <span>الحالة: ${u.lockedByAdmin ? "مقفول 🔒" : "نشط ✅"} | الرمز الحالي: ${u.pin} | الأجهزة الموثوقة: ${u.trustedDevices.length}</span>
            </div>
            <div class="user-row-btns">
                <button type="button" class="btn-outline" onclick="selectUserProfile('${u.id}'); switchView('profile');">فتح وتعديل</button>
                <button type="button" class="btn-gold" onclick="simulateIntrusionAlert('${u.id}')">اختبار تنبيه جهاز جديد</button>
                <button type="button" class="${u.lockedByAdmin ? "btn-success" : "btn-danger"}" onclick="toggleUserLock('${u.id}')">
                    ${u.lockedByAdmin ? "فك القفل" : "قفل الحساب"}
                </button>
            </div>
        `;
        list.appendChild(row);
    });
}

function closeModal(id) {
    document.getElementById(id).classList.remove("open");
}

renderProfile();
