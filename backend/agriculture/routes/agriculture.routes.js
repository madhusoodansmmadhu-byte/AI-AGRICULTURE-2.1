import express from 'express';
import { AgricultureService } from '../services/agriculture.service.js';
import { VegetableRecognitionService } from '../../ai/vegetable-recognition/vegetable-recognition.service.js';

function handleError(response, error) {
  const status = error?.status >= 400 && error?.status < 600 ? error.status : 500;
  return response.status(status).json({ error: error?.code ?? 'request_failed' });
}

export function createAgricultureRouter(deps = {}) {
  const agriculture = deps.agriculture ?? new AgricultureService();
  const recognition = deps.recognition ?? new VegetableRecognitionService();

  const router = express.Router();

  router.get('/vegetables', async (_request, response) => {
    try {
      const vegetables = await agriculture.getVegetables();
      return response.json({ vegetables });
    } catch (error) {
      return handleError(response, error);
    }
  });

  router.get('/weather', async (_request, response) => {
    try {
      const weather = await agriculture.getWeather();
      return response.json({ weather });
    } catch (error) {
      return handleError(response, error);
    }
  });

  router.get('/market-prices', async (_request, response) => {
    try {
      const summary = await agriculture.getAllMarketPrices();
      return response.json(summary);
    } catch (error) {
      return handleError(response, error);
    }
  });

  router.get('/market-prices/:vegetableId', async (request, response) => {
    try {
      const analysis = await agriculture.getVegetableMarketAnalysis(request.params.vegetableId);
      return response.json(analysis);
    } catch (error) {
      return handleError(response, error);
    }
  });

  router.get('/recognition-status', async (_request, response) => {
    try {
      return response.json(await recognition.getStatus());
    } catch (error) {
      return handleError(response, error);
    }
  });

  return router;
}

export const agricultureRouter = createAgricultureRouter();
