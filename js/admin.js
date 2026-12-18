
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://moqhujtoqqufyskyrstd.supabase.co";
const SUPABASE_KEY = "sb_publishable_N4dusVgsoW7kNBOGZLgzDg_2LBWJ6jq";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const rupiah = (number) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(number);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// CEK ADMIN
async function checkAdmin() {
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
        window.location.href = "login.html";
        return false;
    }

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (profileError || profile?.role !== "admin") {
        alert("Halaman ini khusus admin.");
        window.location.href = "login.html";
        return false;
    }

    return true;
}

// MEMUAT PESANAN
async function loadOrders() {
    const { data, error } = await supabase
        .from("orders")
        .select(`
            id,
            weight_kg,
            total_price,
            status,
            payment_status,
            profiles(full_name),
            services(name)
        `)
        .order("created_at", { ascending: false });

    const table = document.getElementById("ordersTable");

    if (error) {
        console.error(error);
        table.innerHTML = `<tr><td colspan="7">Gagal memuat pesanan.</td></tr>`;
        return;
    }

    const total = data.length;
    const pending = data.filter(o => o.status === "Menunggu Konfirmasi").length;
    const completed = data.filter(o => o.status === "Selesai").length;

    document.getElementById("totalOrders").textContent = total;
    document.getElementById("pendingOrders").textContent = pending;
    document.getElementById("completedOrders").textContent = completed;

    if (!total) {
        table.innerHTML = `<tr><td colspan="7">Belum ada pesanan.</td></tr>`;
        return;
    }

    const statuses = [
        "Menunggu Konfirmasi",
        "Pesanan Diterima",
        "Sedang Dicuci",
        "Siap Diambil",
        "Selesai"
    ];

    const payments = ["Belum Bayar", "Lunas"];

    table.innerHTML = data.map(order => `
        <tr>
            <td>${escapeHTML(order.profiles?.full_name || "-")}</td>
            <td>${escapeHTML(order.services?.name || "-")}</td>
            <td>${order.weight_kg} kg</td>
            <td>${rupiah(order.total_price)}</td>

            <td>
                <select data-id="${order.id}" data-type="status">
                    ${statuses.map(status => `
                        <option value="${status}"
                            ${order.status === status ? "selected" : ""}>
                            ${status}
                        </option>
                    `).join("")}
                </select>
            </td>

            <td>
                <select data-id="${order.id}" data-type="payment">
                    ${payments.map(payment => `
                        <option value="${payment}"
                            ${order.payment_status === payment ? "selected" : ""}>
                            ${payment}
                        </option>
                    `).join("")}
                </select>
            </td>

            <td>
                <button data-save="${order.id}">Simpan</button>
            </td>
        </tr>
    `).join("");
}

// SIMPAN PERUBAHAN PESANAN
async function saveOrder(id) {
    const status = document.querySelector(
        `select[data-id="${id}"][data-type="status"]`
    ).value;

    const payment = document.querySelector(
        `select[data-id="${id}"][data-type="payment"]`
    ).value;

    const { error } = await supabase
        .from("orders")
        .update({
            status: status,
            payment_status: payment
        })
        .eq("id", id);

    if (error) {
        alert("Gagal memperbarui pesanan: " + error.message);
        return;
    }

    alert("Pesanan berhasil diperbarui!");
    await loadOrders();
}

// MEMUAT LAYANAN
async function loadServices() {
    const { data, error } = await supabase
        .from("services")
        .select("*")
        .order("id");

    const container = document.getElementById("servicesList");

    if (error) {
        console.error(error);
        container.textContent = "Gagal memuat layanan.";
        return;
    }

    if (!data.length) {
        container.textContent = "Belum ada layanan.";
        return;
    }

    container.innerHTML = data.map(service => `
        <div class="service-item" style="padding:15px; border-bottom:1px solid #ddd;">
            <h3>${escapeHTML(service.name)}</h3>
            <p>${escapeHTML(service.description || "-")}</p>
            <p><strong>${rupiah(service.price_per_kg)}/kg</strong></p>
            <p>Status: ${service.is_active ? "Aktif" : "Nonaktif"}</p>

            <button data-edit-service="${service.id}">
                Edit
            </button>

            <button data-toggle-service="${service.id}">
                ${service.is_active ? "Nonaktifkan" : "Aktifkan"}
            </button>
        </div>
    `).join("");
}

// TAMBAH LAYANAN
document.getElementById("serviceForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = document.getElementById("serviceName").value.trim();
    const description = document.getElementById("serviceDescription").value.trim();
    const price = Number(document.getElementById("servicePrice").value);
    const button = document.getElementById("serviceButton");
    const message = document.getElementById("serviceMessage");

    if (!name || !Number.isFinite(price) || price <= 0) {
        message.textContent = "Masukkan nama dan harga yang valid.";
        return;
    }

    button.disabled = true;
    message.textContent = "Menyimpan layanan...";

    const { error } = await supabase
        .from("services")
        .insert({
            name,
            description,
            price_per_kg: price,
            is_active: true
        });

    button.disabled = false;

    if (error) {
        message.textContent = "Gagal menambahkan layanan: " + error.message;
        return;
    }

    message.textContent = "Layanan berhasil ditambahkan!";
    event.target.reset();
    await loadServices();
});

// EDIT LAYANAN
async function editService(id) {
    const { data: service, error } = await supabase
        .from("services")
        .select("*")
        .eq("id", id)
        .single();

    if (error) {
        alert("Gagal mengambil data layanan.");
        return;
    }

    const name = prompt("Nama layanan:", service.name);
    if (name === null) return;

    const description = prompt("Deskripsi layanan:", service.description || "");
    if (description === null) return;

    const priceInput = prompt("Harga per kg:", service.price_per_kg);
    if (priceInput === null) return;

    const price = Number(priceInput);

    if (!name.trim() || !Number.isFinite(price) || price <= 0) {
        alert("Nama dan harga harus valid.");
        return;
    }

    const { error: updateError } = await supabase
        .from("services")
        .update({
            name: name.trim(),
            description: description.trim(),
            price_per_kg: price
        })
        .eq("id", id);

    if (updateError) {
        alert("Gagal mengedit layanan: " + updateError.message);
        return;
    }

    alert("Layanan berhasil diperbarui!");
    await loadServices();
}

// AKTIFKAN / NONAKTIFKAN LAYANAN
async function toggleService(id) {
    const { data: service, error } = await supabase
        .from("services")
        .select("name, is_active")
        .eq("id", id)
        .single();

    if (error) {
        alert("Gagal mengambil data layanan.");
        return;
    }

    const action = service.is_active ? "menonaktifkan" : "mengaktifkan";

    if (!confirm(`Yakin ingin ${action} layanan ${service.name}?`)) {
        return;
    }

    const { error: updateError } = await supabase
        .from("services")
        .update({ is_active: !service.is_active })
        .eq("id", id);

    if (updateError) {
        alert("Gagal mengubah layanan: " + updateError.message);
        return;
    }

    alert("Status layanan berhasil diubah!");
    await loadServices();
}

// AKSI TOMBOL PESANAN DAN LAYANAN
document.addEventListener("click", async (event) => {
    const saveButton = event.target.closest("[data-save]");
    const editButton = event.target.closest("[data-edit-service]");
    const toggleButton = event.target.closest("[data-toggle-service]");

    if (saveButton) {
        await saveOrder(saveButton.dataset.save);
    }

    if (editButton) {
        await editService(editButton.dataset.editService);
    }

    if (toggleButton) {
        await toggleService(toggleButton.dataset.toggleService);
    }
});

// LOGOUT
document.getElementById("logoutButton").addEventListener("click", async () => {
    await supabase.auth.signOut();
    window.location.href = "login.html";
});

// JALANKAN DASHBOARD
if (await checkAdmin()) {
    await loadOrders();
    await loadServices();
}
