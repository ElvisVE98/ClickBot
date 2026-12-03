
document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('busqueda-precios');
    const tableBody = document.getElementById('tabla-precios')?.querySelector('tbody');

    if (searchInput && tableBody) {
        searchInput.addEventListener('input', () => {
            const query = searchInput.value.toLowerCase().trim();
            
            tableBody.querySelectorAll('tr').forEach(row => {
                
                if (row.querySelector('.empty-cell')) {
                    return;
                }

                const productName = row.cells[0]?.textContent.toLowerCase() || '';
                
                if (productName.includes(query)) {
                    row.style.display = ''; 
                } else {
                    row.style.display = 'none'; 
                }
            });
        });
    }
});