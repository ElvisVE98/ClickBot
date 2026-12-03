
    
    let chartPrediccionDemanda = null;

    
    function dibujarGraficoPrediccion(labels, yhat_values, yhat_lower, yhat_upper, nombreProducto) {
        const ctx = document.getElementById('graficoPrediccionDemanda').getContext('2d');

        if (chartPrediccionDemanda) {
            chartPrediccionDemanda.destroy();
        }

        chartPrediccionDemanda = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Predicción de Demanda',
                        data: yhat_values,
                        borderColor: 'rgb(75, 192, 192)',
                        backgroundColor: 'rgba(75, 192, 192, 0.2)',
                        borderWidth: 2,
                        fill: false,
                        tension: 0.4
                    },
                    {
                        label: 'Intervalo Inferior',
                        data: yhat_lower,
                        borderColor: 'rgba(255, 99, 132, 0.5)',
                        backgroundColor: 'rgba(255, 99, 132, 0.1)',
                        borderWidth: 1,
                        borderDash: [5, 5],
                        fill: '-1',
                        tension: 0.4,
                        pointRadius: 0
                    },
                    {
                        label: 'Intervalo Superior',
                        data: yhat_upper,
                        borderColor: 'rgba(255, 99, 132, 0.5)',
                        backgroundColor: 'rgba(255, 99, 132, 0.1)',
                        borderWidth: 1,
                        borderDash: [5, 5],
                        fill: '1',
                        tension: 0.4,
                        pointRadius: 0
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: `Predicción de Demanda para ${nombreProducto} (Próximos 30 días)`
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false
                    },
                    datalabels: {
                        display: false
                    }
                },
                scales: {
                    x: {
                        type: 'time',
                        time: {
                            unit: 'day',
                            tooltipFormat: 'PPP',
                            displayFormats: {
                                day: 'MMM d'
                            }
                        },
                        title: {
                            display: true,
                            text: 'Fecha'
                        }
                    },
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Unidades Demanda'
                        }
                    }
                }
            }
        });

        document.getElementById('graficoPrediccionDemanda').parentElement.style.display = 'block';
    }


    document.addEventListener('DOMContentLoaded', function() {
        const selectorProducto = document.getElementById('selectorProductoPrediccion');
        const contenedorResultadoPrediccion = document.getElementById('resultadoPrediccion');
        const chartAreaDiv = document.getElementById('graficoPrediccionDemanda').parentElement;
        const recomendacionStockContainer = document.getElementById('recomendacionStockContainer'); 
        
        const mensajeDefault = `
            <p class="text-muted text-center mt-3">Selecciona un producto para ver su predicción de demanda.</p>
            <p class="text-muted text-center">Necesita al menos 2 días con ventas.</p>
        `;

        if (contenedorResultadoPrediccion) {
            contenedorResultadoPrediccion.innerHTML = mensajeDefault;
        }
        recomendacionStockContainer.style.display = 'none'; 
        if (selectorProducto) {
            selectorProducto.addEventListener('change', function() {
                const productoId = this.value;

                if (!productoId) {
                    if (contenedorResultadoPrediccion) {
                        contenedorResultadoPrediccion.innerHTML = mensajeDefault;
                    }
                    chartAreaDiv.style.display = 'none';
                    if (chartPrediccionDemanda) {
                        chartPrediccionDemanda.destroy();
                        chartPrediccionDemanda = null;
                    }
                    recomendacionStockContainer.style.display = 'none'; 
                    recomendacionStockContainer.innerHTML = ''; 
                    return;
                }

                
                if (contenedorResultadoPrediccion) {
                    contenedorResultadoPrediccion.innerHTML = '<div class="text-center mt-3"><div class="spinner-border text-primary" role="status"><span class="sr-only">Cargando predicción...</span></div><p class="chart-title-2">Cargando predicción...</p></div>';
                }
                chartAreaDiv.style.display = 'none'; 
                if (chartPrediccionDemanda) {
                    chartPrediccionDemanda.destroy();
                    chartPrediccionDemanda = null;
                }
                recomendacionStockContainer.style.display = 'none'; 
                recomendacionStockContainer.innerHTML = ''; 


                const apiUrlPrediccion = `/api/predict/product/${productoId}/`; 
                const apiUrlRecomendacionStock = `/api/recomendacion-stock/${productoId}/`; 

                // obtener la predicción de demanda
                fetch(apiUrlPrediccion)
                    .then(response => {
                        if (!response.ok) {
                            return response.json().then(err => { throw new Error(err.error || `HTTP error! status: ${response.status}`); });
                        }
                        return response.json();
                    })
                    .then(dataPrediccion => { 
                        if (contenedorResultadoPrediccion) {
                            let htmlContent = `
                                <div class="alert alert-info mt-3">
                                    <h5 class="alert-heading">Predicción de Demanda para ${dataPrediccion.nombre_producto}</h5>
                                    <p>Se estima una demanda total de <strong>${dataPrediccion.prediccion_demanda_30_dias_total} unidades</strong> para los próximos 30 días.</p>
                                    <p class="mb-0"><strong>Demanda diaria (próx. 30 días):</strong></p>
                                    <div style="max-height: 100px; overflow-y: auto; border: 1px solid #ccc; padding: 5px; border-radius: 4px; background-color: #f9f9f9;">
                                        <ul class="list-unstyled mb-0">
                                            ${dataPrediccion.prediccion_demanda_30_dias_detallada.map((val, index) => `<li>Día ${index + 1}: ${val} unidades</li>`).join('')}
                                        </ul>
                                    </div>
                                    <small class="text-muted mt-2 d-block">${dataPrediccion.mensaje}</small>
                                </div>
                            `;
                            contenedorResultadoPrediccion.innerHTML = htmlContent;

                            if (dataPrediccion.labels && dataPrediccion.yhat_values) {
                                dibujarGraficoPrediccion(dataPrediccion.labels, dataPrediccion.yhat_values, dataPrediccion.yhat_lower, dataPrediccion.yhat_upper, dataPrediccion.nombre_producto);
                            } else {
                                chartAreaDiv.style.display = 'none';
                            }
                        }

                        
                        return fetch(apiUrlRecomendacionStock);
                    })
                    .then(response => {
                        if (!response.ok) {
                            return response.json().then(err => { throw new Error(err.error || `HTTP error! status: ${response.status}`); });
                        }
                        return response.json();
                    })
                    .then(dataRecomendacion => { 
                        if (recomendacionStockContainer) {
                            let htmlContent = `
                                <div class="card shadow p-3">
                                    <h5 class="chart-title-2">Recomendación de Stock para ${dataRecomendacion.nombre_producto}</h5>
                                    <p><strong>Stock Actual:</strong> ${dataRecomendacion.stock_actual} unidades</p>
                                    <p><strong>Punto de Reposición:</strong> ${dataRecomendacion.punto_reposicion} unidades</p>
                                    <p><strong>Ventas Esperadas (próx. mes):</strong> ${dataRecomendacion.ventas_esperadas_mes} unidades</p>
                                    ${dataRecomendacion.recomendacion.necesidad_reponer ? 
                                        `<div class="alert alert-warning mt-3">
                                            <p class="mb-1"><strong>¡Necesidad de Reponer Stock!</strong></p>
                                            <p class="mb-1">Se recomienda pedir <strong>${dataRecomendacion.recomendacion.cantidad_a_pedir} unidades</strong>.</p>
                                            <p class="mb-0">Stock ideal para cubrir la demanda: ${dataRecomendacion.recomendacion.stock_recomendado_ideal} unidades.</p>
                                        </div>` :
                                        `<div class="alert alert-success mt-3">
                                            <p class="mb-0"><strong>Stock Suficiente:</strong> El stock actual es adecuado para cubrir la demanda esperada.</p>
                                            <p class="mb-0">Stock ideal para cubrir la demanda: ${dataRecomendacion.recomendacion.stock_recomendado_ideal} unidades.</p>
                                        </div>`
                                    }
                                    
                                </div>
                            `;
                            recomendacionStockContainer.innerHTML = htmlContent;
                            recomendacionStockContainer.style.display = 'block'; 
                        }
                    })
                    .catch(error => {
                        console.error('Error al obtener la predicción o recomendación de stock:', error);
                        if (contenedorResultadoPrediccion) {
                            contenedorResultadoPrediccion.innerHTML = `<div class="alert alert-danger mt-3">Error al cargar la predicción o recomendación: ${error.message}.</div>`;
                        }
                        chartAreaDiv.style.display = 'none';
                        if (chartPrediccionDemanda) {
                            chartPrediccionDemanda.destroy();
                            chartPrediccionDemanda = null;
                        }
                        recomendacionStockContainer.style.display = 'none'; 
                        recomendacionStockContainer.innerHTML = '';
                    });
            });
        }
    });
