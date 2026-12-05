const canvas = document.getElementById('content');
const addTextButton = document.getElementById('add-text');
const addPhotoButton = document.getElementById('add-photo');
let database;

function openPageDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('pageDatabase', 1);
        request.onupgradeneeded = () => {
            request.result.createObjectStore("page-content", { keyPath: "id" });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

openPageDatabase()
    .then(db => {
        database = db;

        const request = database.transaction("page-content", "readonly").objectStore("page-content").get("main");

        request.onsuccess = () => {
            const savedItems = request.result ? request.result.items : [];

            for (const saved of savedItems) {
                let item;

                if (saved.type === 'photo' && saved.photo) {
                    item = document.createElement('img');
                    item.src = URL.createObjectURL(saved.photo);
                    item.alt = saved.alt || "";
                    item.style.maxWidth = '320px';
                    item.style.maxHeight = '360px';
                    stylePhoto(item);
                    item.photo = saved.photo; // Store the photo data in the img element for saving
                } else if (saved.type === 'text') {
                    item = document.createElement('p');
                    item.contentEditable = true;
                    item.textContent = saved.text || "";
                    item.addEventListener('input', saveContent); // Save content on text change
                }else {
                    continue; // Skip unknown types
                }

                makeMovable(item);
                const wrapper = item.parentElement;
                wrapper.style.left = saved.left;
                wrapper.style.top = saved.top;
            }
            document.getElementById('save-status').textContent = 'Page loaded';
        };

        request.onerror = () => {
            document.getElementById('save-status').textContent = 'Error loading page: ' + request.error;
        }
    })
    .catch(error => {
        document.getElementById('save-status').textContent = 'Error connecting to database: ' + error;
    });

function saveContent() {
    if (!database) return;

    const items = Array.from(canvas.children).map((wrapper) => {
        const item = wrapper.children[1]; // The actual content (text or image)
        const isPhoto = item.tagName === 'IMG';

        return {
            type: isPhoto ? 'photo' : 'text',
            text: isPhoto ? "" : item.textContent,
            photo: wrapper.photo || null,
            alt: isPhoto ? item.alt : "",
            left: wrapper.style.left,
            top: wrapper.style.top
        };
    });

    const transaction = database.transaction("page-content", "readwrite");
    transaction.objectStore("page-content").put({ id: "main", items });
    transaction.oncomplete = () => {
        document.getElementById('save-status').textContent = 'Content saved';
    };
    transaction.onerror = () => {
        document.getElementById('save-status').textContent = 'Error saving content: ' + transaction.error;
    }
};
canvas.style.position = 'relative';
canvas.style.minHeight = '600px';
document.getElementById('save-status').textContent = 'Editor connected';

function stylePhoto(img) {
    img.style.maxWidth = "320px";
    img.style.maxHeight = "360px";
    img.style.boxShadow = "0 4px 8px rgba(253, 250, 250, 0.64)";
    img.style.borderRadius = "8px";
    img.style.border = "1px solid #7c1717";
}

function makeMovable(item){
    const wrapper = document.createElement('div');
    wrapper.photo = item.photo || null; // Store the photo data in the wrapper for saving
    const handle = document.createElement('button');
    const offset = canvas.children.length * 30 + 10; // Offset each new item by 30px to avoid overlap
    wrapper.style.position = 'absolute';
    wrapper.style.top = `${offset}px`;
    wrapper.style.left = `${offset}px`;
    handle.type = 'button';

    const handleImage = document.createElement('img');
    //widened by keenicon from Noun Project (CC BY 3.0)
    handleImage.src = '/images/move.png';
    handleImage.style.width = '28px';
    handleImage.style.height = '28px';
    handleImage.style.display = 'inline-block';
    handleImage.style.objectFit = 'contain';

    handle.appendChild(handleImage);

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.textContent = 'Delete';
    deleteButton.style.border = '1px solid #7c1717';
    deleteButton.style.cursor = 'pointer';
    deleteButton.style.padding = '2px 5px';
    deleteButton.style.marginBottom = '5px';
    deleteButton.style.display = 'inline-block';
    deleteButton.style.userSelect = 'none'; // Prevent text selection while dragging

    deleteButton.addEventListener('click', () => {
        wrapper.remove();
        saveContent(); // Save the content after deleting an item
    });
    let activePointer= null;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;

    handle.style.touchAction = 'none'; // Prevent default touch actions like scrolling

    handle.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        activePointer = event.pointerId;
        startX = event.clientX;
        startY = event.clientY;
        startLeft = wrapper.offsetLeft;
        startTop = wrapper.offsetTop;
        handle.setPointerCapture(activePointer);
    });

    handle.addEventListener('pointermove', (event) => {
        if (event.pointerId !== activePointer) {
            return;
        }
        
        const maxLeft = canvas.clientWidth - wrapper.offsetWidth;
        const maxTop = canvas.clientHeight - wrapper.offsetHeight;
        const left = Math.min(Math.max(startLeft + (event.clientX - startX), 0), maxLeft);
        const top = Math.min(Math.max(startTop + (event.clientY - startY), 0), maxTop);
        wrapper.style.left = `${left}px`;
        wrapper.style.top = `${top}px`;
    });

    function stopDragging(event) {
        if (event.pointerId === activePointer) {
            activePointer = null;
            handle.releasePointerCapture(event.pointerId);
            saveContent(); // Save the content after moving an item
        }
    }

    handle.addEventListener('pointerup', stopDragging);
    handle.addEventListener('pointercancel', stopDragging);

    wrapper.append(handle, item, deleteButton);
    canvas.appendChild(wrapper);
}

saveContent(); // Initial save to create the database entry if it doesn't exist

addTextButton.addEventListener('click', () => {
    const text = document.createElement('p');
    text.contentEditable = true;
    text.textContent = 'New Text';
    text.addEventListener('input', saveContent); // Save content on text change
    makeMovable(text);
    saveContent(); // Save content after adding a new text
    text.focus();
});

addPhotoButton.addEventListener('change', () => {
    for (const file of addPhotoButton.files) {
        if (!file.type.startsWith('image/')) {
            continue;
        }
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.alt= file.name;
        stylePhoto(img);

        img.style.border = '1px solid #7c1717';
        img.photo = file; // Store the photo data in the img element for saving
        makeMovable(img);
        saveContent(); // Save content after adding a photo
    }

    addPhotoButton.value = ''; // Reset the input so the same file can be selected again
});