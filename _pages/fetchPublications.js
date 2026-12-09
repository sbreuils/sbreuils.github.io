const HAL_API_URL =
	"https://api.archives-ouvertes.fr/search/?omitHeader=true&wt=json&q=Breuils%20Stephane&sort=producedDate_tdate+desc&fq={!tag%3Dtag0__docType_s}docType_s%3A(%22ART%22+OR+%22COMM%22+OR+%22OUV%22+OR+%22COUV%22+OR+%22DOUV%22+OR+%22REPORT%22+OR+%22THESE%22+OR+%22HDR%22+OR+%22LECTURE%22+OR+%22UNDEFINED%22)&defType=edismax&rows=1000&fl=uri_s%2CdocType_s%2Ctitle_s%2CauthFullName_s%2CproducedDate_s%2CjournalTitle_s%2CjournalPublisher_s%2Cvolume_s%2Cnumber_s%2Cpage_s%2CbookTitle_s%2CconferenceTitle_s%2CconferenceStartDate_s&sort=producedDate_s%20desc";

const ARXIV_PREPRINTS_URL = "../assets/data/arxiv_preprints.json";

function normalizeTitle(title) {
	return String(title || "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

function escapeHtml(text) {
	return String(text || "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function sortDateKey(dateStr) {
	const parts = String(dateStr || "0000").split("-");
	const y = (parts[0] || "0000").padStart(4, "0");
	const m = (parts[1] || "00").padStart(2, "0");
	const d = (parts[2] || "00").padStart(2, "0");
	return `${y}-${m}-${d}`;
}

Promise.all([
	fetch(HAL_API_URL)
		.then(response => response.json())
		.then(data => (data && data.response && data.response.docs) || [])
		.catch(() => []),
	fetch(ARXIV_PREPRINTS_URL)
		.then(response => (response.ok ? response.json() : { docs: [] }))
		.then(data => (data && Array.isArray(data.docs) ? data.docs : []))
		.catch(() => [])
]).then(([halDocs, arxivDocs]) => {
	const halTitles = new Set();
	for (const doc of halDocs) {
		if (Array.isArray(doc.title_s)) {
			for (const t of doc.title_s) {
				halTitles.add(normalizeTitle(t));
			}
		}
	}

	const mergedDocs = halDocs.slice();
	for (const doc of arxivDocs) {
		const titles = Array.isArray(doc.title_s) ? doc.title_s : [doc.title_s];
		const alreadyInHal = titles.some(t => halTitles.has(normalizeTitle(t)));
		if (!alreadyInHal) {
			mergedDocs.push(doc);
		}
	}

	mergedDocs.sort((a, b) => sortDateKey(b.producedDate_s).localeCompare(sortDateKey(a.producedDate_s)));
	appendData(mergedDocs);
});

function appendData(docs) {
	const mainContainer = document.getElementById("sbreuils_papers");
	if (!mainContainer) return;

	const div = document.createElement("div");
	div.className = "boxed-content";
	div.innerHTML = " There are, for the moment, " + docs.length + " publications and preprints (HAL &amp; arXiv).";
	mainContainer.appendChild(div);

	const years = [];

	for (let i = 0; i < docs.length; i++) {
		const doc = docs[i];
		const doctype = doc.docType_s || "";
		const date = String(doc.producedDate_s || "");
		const year = date.slice(0, 4);

		if (year && !years.includes(year)) {
			years.push(year);
			const div_year = document.createElement("div");
			div_year.innerHTML = "<h2>" + escapeHtml(year) + "</h2>";
			mainContainer.appendChild(div_year);
		}

		const div_box = document.createElement("div");
		div_box.className = "boxed-content";

		const typeLabels = {
			ART: "<h3>Journal</h3>",
			OUV: "Book",
			COUV: "Book Chapter",
			DOUV: "Proceedings",
			THESE: "<h3>Thesis</h3>",
			COMM: "<h3>Conference</h3>",
			REPORT: "Report",
			HDR: "<h3>HDR</h3>",
			LECTURE: "Lecture",
			UNDEFINED: "<h3>Preprint</h3>"
		};

		if (typeLabels[doctype]) {
			const div_type = document.createElement("div");
			div_type.className = "article-type";
			div_type.innerHTML = typeLabels[doctype];
			div_box.appendChild(div_type);
		}

		const title = Array.isArray(doc.title_s) ? doc.title_s[0] : doc.title_s;
		const div_title = document.createElement("div");
		div_title.className = "article-title";
		div_title.innerHTML = "<b><i>" + escapeHtml(title) + "</i></b>";
		div_box.appendChild(div_title);

		const authors = Array.isArray(doc.authFullName_s) ? doc.authFullName_s : [];
		if (authors.length > 0) {
			const div_authors = document.createElement("div");
			div_authors.className = "authors";
			div_authors.textContent = authors.join(", ");
			div_box.appendChild(div_authors);
		}

		if (doctype == "ART") {
			const div_journal = document.createElement("div");
			div_journal.className = "journal";
			div_journal.innerHTML = "in <i>" + escapeHtml(doc.journalTitle_s) + "</i>";
			if (doc.journalPublisher_s) {
				div_journal.innerHTML += ", <i>" + escapeHtml(doc.journalPublisher_s) + "</i>";
			}
			if (doc.volume_s) {
				div_journal.innerHTML += ", vol. " + escapeHtml(doc.volume_s);
			}
			if (doc.number_s) {
				div_journal.innerHTML += ", num. " + escapeHtml(doc.number_s);
			}
			if (doc.page_s) {
				div_journal.innerHTML += ", " + escapeHtml(doc.page_s);
			}
			div_box.appendChild(div_journal);
		} else if (doctype == "COMM") {
			const div_journal = document.createElement("div");
			div_journal.className = "journal";
			div_journal.innerHTML = "in proceedings of the <i>" + escapeHtml(doc.conferenceTitle_s) + "</i>";
			if (doc.page_s) {
				div_journal.innerHTML += ", " + escapeHtml(doc.page_s);
			}
			div_box.appendChild(div_journal);
		} else if (doctype == "OUV") {
			const div_journal = document.createElement("div");
			div_journal.className = "journal";
			div_journal.innerHTML = escapeHtml(doc.bookTitle_s);
			if (doc.volume_s) {
				div_journal.innerHTML += ", vol. " + escapeHtml(doc.volume_s);
			}
			if (doc.number_s) {
				div_journal.innerHTML += ", num. " + escapeHtml(doc.number_s);
			}
			if (doc.page_s) {
				div_journal.innerHTML += ", " + escapeHtml(doc.page_s);
			}
			div_box.appendChild(div_journal);
		} else if (doctype == "COUV") {
			const div_journal = document.createElement("div");
			div_journal.className = "journal";
			div_journal.innerHTML = "in " + escapeHtml(doc.bookTitle_s);
			if (doc.volume_s) {
				div_journal.innerHTML += ", vol. " + escapeHtml(doc.volume_s);
			}
			if (doc.number_s) {
				div_journal.innerHTML += ", num. " + escapeHtml(doc.number_s);
			}
			if (doc.page_s) {
				div_journal.innerHTML += ", " + escapeHtml(doc.page_s);
			}
			div_box.appendChild(div_journal);
		} else if (doctype == "REPORT") {
			const div_journal = document.createElement("div");
			div_journal.className = "journal";
			div_journal.innerHTML = "";
			if (doc.volume_s) {
				div_journal.innerHTML += ", vol. " + escapeHtml(doc.volume_s);
			}
			if (doc.number_s) {
				div_journal.innerHTML += ", num. " + escapeHtml(doc.number_s);
			}
			if (doc.page_s) {
				div_journal.innerHTML += ", " + escapeHtml(doc.page_s);
			}
			div_box.appendChild(div_journal);
		} else if (doctype == "UNDEFINED") {
			const div_journal = document.createElement("div");
			div_journal.className = "journal";
			if (doc.source === "arXiv" && doc.arxivId_s) {
				div_journal.innerHTML = "in <i>arXiv:" + escapeHtml(doc.arxivId_s) + "</i>";
			} else {
				div_journal.innerHTML = "in <i>HAL preprint</i>";
			}
			div_box.appendChild(div_journal);
		}

		const div_date = document.createElement("div");
		div_date.className = "article-date";
		div_date.textContent = year;
		div_box.appendChild(div_date);

		const div_url = document.createElement("div");
		div_url.className = "reference";
		if (doc.source === "arXiv" && doc.arxivId_s) {
			const absUrl = escapeHtml(doc.uri_s);
			const pdfUrl = escapeHtml("https://arxiv.org/pdf/" + doc.arxivId_s);
			div_url.innerHTML =
				'<a href="' + absUrl + '" target="_blank" rel="noopener noreferrer">arXiv</a> | ' +
				'<a href="' + pdfUrl + '" target="_blank" rel="noopener noreferrer">PDF</a>';
		} else if (doc.uri_s) {
			div_url.innerHTML =
				'<a href="' + escapeHtml(doc.uri_s) + '" target="_blank" rel="noopener noreferrer">PDF</a>';
		}
		div_box.appendChild(div_url);

		mainContainer.appendChild(div_box);
	}
}
