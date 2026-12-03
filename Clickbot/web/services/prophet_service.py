import pandas as pd
from prophet import Prophet
from prophet.diagnostics import cross_validation, performance_metrics

def predecir_demanda(ventas_historicas_list: list):
    """
    Procesa un listado de ventas históricas, entrena un modelo Prophet
    y genera la predicción para los siguientes 30 días, además de calcular
    el MAPE (Mean Absolute Percentage Error) mediante validación cruzada.
    
    Retorna:
        prediccion (pd.DataFrame): DataFrame con el resultado de la predicción (ds, yhat, yhat_lower, yhat_upper, etc.)
        mape_score (float | None): Puntuación MAPE en porcentaje, o None si falla.
    """
    df = pd.DataFrame(ventas_historicas_list)
    df = df.rename(columns={'idventas__fechaventa': 'ds', 'cantidad': 'y'})
    df['ds'] = pd.to_datetime(df['ds'])
    df = df.groupby('ds')['y'].sum().reset_index()

    if len(df) < 2:
        raise ValueError("No hay suficientes puntos de datos para generar una predicción (mínimo 2 días de ventas).")

    num_dias_venta = len(df)
    if num_dias_venta < 30:
        # Desactivamos estacionalidad para pocos datos para evitar predicciones descontroladas
        modelo = Prophet(
            growth='flat',
            daily_seasonality=False,
            weekly_seasonality=False,
            yearly_seasonality=False
        )
    else:
        # Modelo completo
        modelo = Prophet(
            seasonality_mode='multiplicative',
            daily_seasonality=True,
            weekly_seasonality=True,
            yearly_seasonality=False
        )

    df['floor'] = 0
    modelo.fit(df)

    # Validación cruzada para calcular métricas de error
    mape_score = None
    try:
        df_cv = cross_validation(modelo, initial='30 days', period='30 days', horizon='30 days', parallel="threads")
        df_metrics = performance_metrics(df_cv)
        mape_score = df_metrics['mape'].mean() * 100
    except Exception as e_cv:
        # Permitimos que continúe y falle silenciosamente para la validación cruzada,
        # tal como lo hacía la lógica original.
        pass

    # Generar predicción a 30 días futuro
    futuro = modelo.make_future_dataframe(periods=30, include_history=False)
    futuro['floor'] = 0
    prediccion = modelo.predict(futuro)

    return prediccion, mape_score
