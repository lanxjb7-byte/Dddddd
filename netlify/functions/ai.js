
const DEFAULT_MODEL = process.env.OPENROUTER_MODEL || "openrouter/free";

// AI Teacher dan AI Agent menggunakan satu API Key,
// tetapi masing-masing dapat menggunakan model berbeda.
function getModel(action) {
  if (action === "agent") {
    return process.env.OPENROUTER_AGENT_MODEL || DEFAULT_MODEL;
  }

  return process.env.OPENROUTER_TUTOR_MODEL || DEFAULT_MODEL;
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: corsHeaders(), body: "" };
  }

  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed." });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return json(500, {
      error: "OPENROUTER_API_KEY belum diatur di Vercel Environment Variables."
    });
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const { action } = body;

    const selectedModel = getModel(action);

    let system =
      "Kamu Codex AI, tutor coding yang cepat dan akurat. Jawab Bahasa Indonesia secara langsung, ringkas, dan fokus pada inti. Hindari pembukaan, pengulangan, dan penjelasan yang tidak diperlukan. Untuk pertanyaan sederhana, jawab dalam 1-4 kalimat. Utamakan jawaban singkat dan langsung. Jika diminta kode, berikan solusi lengkap tetapi efisien.";

    let prompt = "";

    // =========================
    // AI TEACHER - TUTOR
    // =========================
    if (action === "tutor") {
      const message = String(body.message || "").slice(0, 5000);

      if (!message.trim()) {
        return json(400, { error: "Pertanyaan kosong." });
      }

      prompt = message;

    // =========================
    // AI TEACHER - CODE REVIEW
    // =========================
    } else if (action === "review") {
      const html = String(body.html || "").slice(0, 12000);
      const css = String(body.css || "").slice(0, 12000);
      const js = String(body.js || "").slice(0, 12000);

      system += " Periksa kode secara teliti. Bedakan error nyata dari saran gaya. Jangan menyatakan kode benar jika belum memeriksanya. Tulis hasil dalam Markdown yang rapi untuk dibaca di layar HP. WAJIB gunakan susunan: ## Ringkasan, satu paragraf singkat; ## Status, satu baris dengan ✅ Valid / ⚠️ Perlu perbaikan / ❌ Ada error; ## Temuan, daftar bernomor maksimal 5 temuan dengan format **Lokasi:**, **Masalah:**, **Dampak:**, **Perbaikan:**; ## Contoh kode yang diperbaiki, gunakan fenced code block dengan label bahasa jika memang ada perbaikan; ## Saran berikutnya, maksimal 3 bullet. Jangan gunakan tabel Markdown, jangan menulis garis pemisah berulang, jangan menaruh seluruh jawaban dalam satu paragraf, jangan mengeluarkan markdown mentah yang tidak terstruktur. Jika tidak ada masalah, katakan jelas dan berikan paling banyak 3 saran peningkatan.";

      const language = String(body.language || "HTML/CSS/JavaScript").slice(0, 40);
      const code = String(body.code || "").slice(0, 16000);

      prompt = `Review kode ${language}. Jawab ringkas, mudah dipindai, maksimal 5 temuan dan contoh perbaikan yang relevan. Jangan mengarang error.

Kode pilihan:
${code}

HTML:
${html}

CSS:
${css}

JavaScript:
${js}`;

    // =========================
    // AI TEACHER - EXAM
    // =========================
    } else if (action === "exam") {
      const topic = String(body.topic || "HTML, CSS, JavaScript").slice(0, 100);
      const level = String(body.level || "Pemula").slice(0, 40);

      system =
        "Kamu pembuat soal ujian pemrograman. Hasilkan soal yang akurat, tidak ambigu, dan sesuai level. Output WAJIB JSON valid tanpa markdown.";

      prompt = `Buat tepat 5 soal pilihan ganda tentang ${topic}, level ${level}, dalam Bahasa Indonesia. Setiap soal punya 4 opsi dan satu jawaban benar. Format JSON persis: {"questions":[{"question":"...","options":["...","...","...","..."],"answer":0,"explanation":"..."}]}. answer adalah indeks 0 sampai 3.`;

    // =========================
    // AI AGENT
    // =========================
    } else if (action === "agent") {
      const userPrompt = String(body.prompt || "").slice(0, 18000);

      if (!userPrompt.trim()) {
        return json(400, { error: "Instruksi project kosong." });
      }

      system =
        "Kamu CODEX AI Agent, senior full-stack web engineer. Tugas hanya membuat WEBSITE (HTML/CSS/JS dan framework berbasis file statis bila diminta), bukan APK atau aplikasi Android. Buat project yang benar-benar dapat dijalankan, responsive, accessible, dan konsisten. Perhatikan instruksi panjang, jangan mengabaikan detail. Output WAJIB JSON valid tanpa markdown dengan bentuk {\"files\":[{\"path\":\"index.html\",\"content\":\"...\"}]}. Isi file lengkap, gunakan path relatif aman, maksimal 12 file, jangan sertakan node_modules, secrets, API keys, atau token. Untuk project web standar minimal hasilkan index.html, style.css, app.js. Pastikan referensi file saling cocok. Jangan menambahkan klaim bahwa website sudah online.";

      prompt = `Bangun project website berikut sesuai semua persyaratan. Berikan source file lengkap dan saling terhubung.

${userPrompt}`;

    // =========================
    // AI DIAGNOSTIC / REPAIR
    // =========================
    } else if (action === "repair") {
      const message = String(body.message || "").slice(0, 5000);

      system =
        "Kamu CODEX System Diagnostic Assistant. Berikan diagnosis yang jujur, langkah pemeriksaan terurut, dan solusi yang bisa dilakukan. Jangan mengklaim sudah mengubah atau memperbaiki sistem karena kamu hanya menganalisis konteks.";

      prompt = message;

    // =========================
    // PUBLISH / DEPLOY
    // =========================
    } else if (action === "publish") {
      const platform = String(body.platform || "").toLowerCase();
      const operation = String(body.operation || "publish").toLowerCase();
      const token = String(body.token || "").slice(0, 4000);

      const name = String(body.name || "codex-web-project")
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 50);

      const targetId = String(body.targetId || "").trim().slice(0, 200);
      const files = Array.isArray(body.files) ? body.files.slice(0, 30) : [];

      if (
        !token ||
        !["netlify", "vercel"].includes(platform) ||
        !["publish", "redeploy", "rename"].includes(operation)
      ) {
        return json(400, {
          error: "Platform, operasi, atau token tidak valid."
        });
      }

      if (operation !== "publish" && !targetId) {
        return json(400, {
          error: "Masukkan Site ID (Netlify) atau Project ID (Vercel) yang sudah ada."
        });
      }

      if (operation !== "rename" && !files.length) {
        return json(400, {
          error: "Belum ada file website untuk deployment."
        });
      }

      if (
        files.some(f =>
          !f ||
          typeof f.path !== "string" ||
          typeof f.content !== "string" ||
          f.content.length > 500000 ||
          f.path.includes("..")
        )
      ) {
        return json(400, {
          error: "File project tidak valid atau terlalu besar."
        });
      }

      if (platform === "netlify") {
        if (operation === "rename") {
          const r = await fetch(
            `https://api.netlify.com/api/v1/sites/${encodeURIComponent(targetId)}`,
            {
              method: "PATCH",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({ name })
            }
          );

          const d = await r.json().catch(() => ({}));

          if (!r.ok) {
            return json(r.status, {
              error: d.message || "Rename site Netlify gagal."
            });
          }

          return json(200, {
            operation,
            name: d.name,
            url: d.ssl_url || d.url || `https://${d.name}.netlify.app`,
            siteId: d.id
          });
        }

        const zipBuffer = await makeZip(files);
        let site = null;

        if (operation === "publish") {
          const r = await fetch(
            "https://api.netlify.com/api/v1/sites",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({ name })
            }
          );

          site = await r.json().catch(() => ({}));

          if (!r.ok && r.status !== 422) {
            return json(r.status, {
              error: site.message || "Gagal membuat site Netlify."
            });
          }

          if (!site.id) {
            const list = await fetch(
              "https://api.netlify.com/api/v1/sites?filter=all",
              {
                headers: {
                  Authorization: `Bearer ${token}`
                }
              }
            );

            const sites = await list.json().catch(() => []);

            site = Array.isArray(sites)
              ? sites.find(x => x.name === name)
              : null;
          }

        } else {
          const r = await fetch(
            `https://api.netlify.com/api/v1/sites/${encodeURIComponent(targetId)}`,
            {
              headers: {
                Authorization: `Bearer ${token}`
              }
            }
          );

          site = await r.json().catch(() => ({}));

          if (!r.ok) {
            return json(r.status, {
              error: site.message || "Site Netlify tidak ditemukan atau token tidak punya akses."
            });
          }
        }

        if (!site?.id) {
          return json(502, {
            error: "Site Netlify tidak ditemukan."
          });
        }

        const deploy = await fetch(
          `https://api.netlify.com/api/v1/sites/${site.id}/deploys`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/zip"
            },
            body: zipBuffer
          }
        );

        const deployed = await deploy.json().catch(() => ({}));

        if (!deploy.ok) {
          return json(deploy.status, {
            error: deployed.message || "Upload deploy Netlify gagal."
          });
        }

        return json(200, {
          operation: operation === "publish" ? "publish" : "redeploy",
          url: site.ssl_url || site.url || `https://${site.name}.netlify.app`,
          deployId: deployed.id,
          siteId: site.id,
          name: site.name
        });
      }

      if (operation === "rename") {
        const r = await fetch(
          `https://api.vercel.com/v9/projects/${encodeURIComponent(targetId)}`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({ name })
          }
        );

        const d = await r.json().catch(() => ({}));

        if (!r.ok) {
          return json(r.status, {
            error: d.error?.message || "Rename project Vercel gagal."
          });
        }

        return json(200, {
          operation,
          name: d.name,
          projectId: d.id,
          url: d.targets?.production?.url
            ? `https://${d.targets.production.url}`
            : ""
        });
      }

      const payload = {
        name,
        files: files.map(f => ({
          file: f.path.replace(/^\/+/, ""),
          data: Buffer.from(f.content, "utf8").toString("base64"),
          encoding: "base64"
        })),
        projectSettings: { framework: null }
      };

      if (operation === "redeploy") {
        payload.projectId = targetId;
      }

      const r = await fetch(
        "https://api.vercel.com/v13/deployments",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        }
      );

      const d = await r.json().catch(() => ({}));

      if (!r.ok) {
        return json(r.status, {
          error: d.error?.message || "Vercel deployment gagal."
        });
      }

      return json(200, {
        operation: operation === "publish" ? "publish" : "redeploy",
        url: d.url ? `https://${d.url}` : "",
        deploymentId: d.id,
        projectId: d.projectId || targetId,
        name: d.name || name
      });

    } else {
      return json(400, {
        error: "Action tidak dikenal."
      });
    }

    // =========================
    // OPENROUTER REQUEST
    // =========================
    const upstream = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.SITE_URL ||
            "https://codex-academy-lixx.vercel.app",
          "X-Title": "CODEX ACADEMY"
        },

        body: JSON.stringify({
          model: selectedModel,

          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt }
          ],

          temperature: action === "exam" ? 0.65 : 0.2,

          max_tokens:
            action === "exam" ? 850 :
            action === "review" ? 1300 :
            action === "agent" ? 7000 :
            action === "tutor" ? 650 : 1600
        })
      }
    );

    const data = await upstream.json().catch(() => null);

    if (!data) {
      return json(502, {
        error: `OpenRouter mengirim respons bukan JSON (HTTP ${upstream.status}). Periksa model dan status provider.`
      });
    }

    if (!upstream.ok) {
  const err = data?.error || {};
  const metadata = err.metadata || {};

  const details = [
    `HTTP: ${upstream.status}`,
    `Model: ${selectedModel}`,
    `Pesan: ${err.message || "OpenRouter error"}`,
    metadata.provider_name
      ? `Provider: ${metadata.provider_name}`
      : "",
    metadata.raw
      ? `Detail: ${String(metadata.raw).slice(0, 500)}`
      : "",
    err.code ? `Kode: ${err.code}` : ""
  ].filter(Boolean);

  console.error("CODEX OpenRouter Agent Error:", {
    status: upstream.status,
    model: selectedModel,
    error: err
  });

  return json(upstream.status, {
    error: details.join(" | ")
  });
    }

    const answer = data?.choices?.[0]?.message?.content || "";

    if (!answer.trim()) {
      return json(502, {
        error: "Provider AI mengirim jawaban kosong. Coba lagi."
      });
    }

    // =========================
    // AI AGENT JSON RESPONSE
    // =========================
    if (action === "agent") {
      const cleaned = answer
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();

      let parsed;

      try {
        parsed = JSON.parse(cleaned);
      } catch {
        return json(502, {
          error: "AI mengirim format project tidak valid. Coba pecah instruksi menjadi beberapa bagian."
        });
      }

      if (!Array.isArray(parsed.files)) {
        return json(502, {
          error: "Daftar file project tidak ditemukan."
        });
      }

      return json(200, {
        files: parsed.files.slice(0, 12)
      });
    }

    // =========================
    // AI EXAM JSON RESPONSE
    // =========================
    if (action === "exam") {
      const cleaned = answer
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();

      let parsed;

      try {
        parsed = JSON.parse(cleaned);
      } catch {
        return json(502, {
          error: "AI mengirim format ujian yang tidak valid. Coba buat ulang."
        });
      }

      if (!Array.isArray(parsed.questions)) {
        return json(502, {
          error: "Format soal tidak ditemukan."
        });
      }

      const questions = parsed.questions
        .slice(0, 5)
        .filter(q =>
          typeof q.question === "string" &&
          Array.isArray(q.options) &&
          q.options.length === 4 &&
          Number.isInteger(Number(q.answer)) &&
          Number(q.answer) >= 0 &&
          Number(q.answer) <= 3
        );

      if (!questions.length) {
        return json(502, {
          error: "Soal dari AI tidak valid."
        });
      }

      return json(200, { questions });
    }

    return json(200, {
      title: action === "review"
        ? "Hasil pemeriksaan kode"
        : "Jawaban AI Teacher",
      answer
    });

  } catch (error) {
    console.error("CODEX AI error:", error);

    return json(500, {
      error: error.message || "Terjadi kesalahan server."
    });
  }
};

// =========================
// CORS
// =========================
function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };
}

function json(statusCode, payload) {
  return {
    statusCode,
    headers: corsHeaders(),
    body: JSON.stringify(payload)
  };
}

// =========================
// ZIP GENERATOR
// =========================
async function makeZip(files) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;

    for (let k = 0; k < 8; k++) {
      c = (c & 1)
        ? (0xedb88320 ^ (c >>> 1))
        : (c >>> 1);
    }

    return c >>> 0;
  });

  const crc32 = b => {
    let c = 0xffffffff;

    for (const x of b) {
      c = crcTable[(c ^ x) & 255] ^ (c >>> 8);
    }

    return (c ^ 0xffffffff) >>> 0;
  };

  const chunks = [];
  const central = [];
  let offset = 0;

  const enc = new TextEncoder();

  for (const f of files) {
    const name = enc.encode(
      String(f.path).replace(/^\/+/, "")
    );

    const data = enc.encode(f.content);
    const crc = crc32(data);

    const local = new Uint8Array(
      30 + name.length + data.length
    );

    const v = new DataView(local.buffer);

    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, data.length, true);
    v.setUint32(22, data.length, true);
    v.setUint16(26, name.length, true);

    local.set(name, 30);
    local.set(data, 30 + name.length);

    chunks.push(local);

    const cd = new Uint8Array(46 + name.length);
    const d = new DataView(cd.buffer);

    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, data.length, true);
    d.setUint32(24, data.length, true);
    d.setUint16(28, name.length, true);
    d.setUint32(42, offset, true);

    cd.set(name, 46);
    central.push(cd);

    offset += local.length;
  }

  const centralSize = central.reduce(
    (n, x) => n + x.length,
    0
  );

  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);

  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, central.length, true);
  ev.setUint16(10, central.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  return Buffer.concat(
    [...chunks, ...central, end].map(x => Buffer.from(x))
  );
}
