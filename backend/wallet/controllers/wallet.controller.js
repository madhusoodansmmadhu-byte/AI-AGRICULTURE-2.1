import { createAppError } from '../../shared/services/json-store.service.js';

function handleError(response, error) {
  const status = error?.status >= 400 && error?.status < 600 ? error.status : 500;
  return response.status(status).json({
    error: error?.code ?? 'wallet_request_failed',
    ...(error?.details ? { details: error.details } : {}),
  });
}

export function createFarmerWalletController({ wallet }) {
  return {
    async summary(request, response) {
      try {
        const farmerId = request.farmerProfile.farmerId;
        const [summary, stats] = await Promise.all([
          wallet.getWalletSummary('farmer', farmerId),
          wallet.getWalletStatsForDashboard('farmer', farmerId),
        ]);
        return response.json({ success: true, wallet: summary, stats });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async history(request, response) {
      try {
        const farmerId = request.farmerProfile.farmerId;
        const result = await wallet.listHistory('farmer', farmerId, {
          filter: typeof request.query?.filter === 'string' ? request.query.filter : 'all',
          page: request.query?.page,
          limit: request.query?.limit,
        });
        return response.json({ success: true, ...result });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async withdraw(request, response) {
      try {
        const farmerId = request.farmerProfile.farmerId;
        const body = request.body ?? {};
        const result = await wallet.withdrawDemoMoney(farmerId, {
          amountRupees: body.amountRupees ?? body.amount,
          clientRequestId: body.clientRequestId,
        });
        return response.status(result.duplicate ? 200 : 201).json({
          success: true,
          ...result,
        });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async receipt(request, response) {
      try {
        const farmerId = request.farmerProfile.farmerId;
        const receipt = await wallet.getReceipt('farmer', farmerId, request.params.receiptId);
        if (request.query?.format === 'html') {
          const html = wallet.renderReceiptHtml(receipt, {
            language: request.query.lang,
            download: request.query.download === '1',
          });
          if (request.query?.download === '1') {
            response.setHeader('Content-Disposition', `attachment; filename="receipt-${receipt.receiptId}.html"`);
          }
          response.setHeader('Content-Type', 'text/html; charset=utf-8');
          return response.send(html);
        }
        return response.json({ success: true, receipt });
      } catch (error) {
        return handleError(response, error);
      }
    },
  };
}

export function createBuyerWalletController({ wallet }) {
  return {
    async summary(request, response) {
      try {
        const buyerId = request.buyerProfile.buyerId;
        const [summary, stats] = await Promise.all([
          wallet.getWalletSummary('buyer', buyerId),
          wallet.getWalletStatsForDashboard('buyer', buyerId),
        ]);
        return response.json({ success: true, wallet: summary, stats });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async history(request, response) {
      try {
        const buyerId = request.buyerProfile.buyerId;
        const result = await wallet.listHistory('buyer', buyerId, {
          filter: typeof request.query?.filter === 'string' ? request.query.filter : 'all',
          page: request.query?.page,
          limit: request.query?.limit,
        });
        return response.json({ success: true, ...result });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async recharge(request, response) {
      try {
        const buyerId = request.buyerProfile.buyerId;
        const body = request.body ?? {};
        const result = await wallet.rechargeDemoMoney(buyerId, {
          amountRupees: body.amountRupees ?? body.amount,
          clientRequestId: body.clientRequestId,
        });
        return response.status(result.duplicate ? 200 : 201).json({
          success: true,
          ...result,
        });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async reservations(request, response) {
      try {
        const buyerId = request.buyerProfile.buyerId;
        const reservations = await wallet.listBuyerReservations(buyerId, {
          status: typeof request.query?.status === 'string' ? request.query.status : 'all',
        });
        return response.json({ success: true, reservations });
      } catch (error) {
        return handleError(response, error);
      }
    },

    async receipt(request, response) {
      try {
        const buyerId = request.buyerProfile.buyerId;
        const receipt = await wallet.getReceipt('buyer', buyerId, request.params.receiptId);
        if (request.query?.format === 'html') {
          const html = wallet.renderReceiptHtml(receipt, {
            language: request.query.lang,
            download: request.query.download === '1',
          });
          if (request.query?.download === '1') {
            response.setHeader('Content-Disposition', `attachment; filename="receipt-${receipt.receiptId}.html"`);
          }
          response.setHeader('Content-Type', 'text/html; charset=utf-8');
          return response.send(html);
        }
        return response.json({ success: true, receipt });
      } catch (error) {
        return handleError(response, error);
      }
    },

    rejectBuyerWithdraw(_request, response) {
      const err = createAppError(403, 'withdrawal_farmer_only', 'Demo withdrawals are restricted to registered farmer wallets.');
      return handleError(response, err);
    },
  };
}
