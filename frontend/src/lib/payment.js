export async function payOrder(orderId) {
  const token = localStorage.getItem("token");

  const res = await fetch(`/api/payments/mono/${orderId}`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`
    }
  });

  const data = await res.json();

  if (data.pageUrl) {
    window.location.href = data.pageUrl;
  } else {
    alert("Ошибка оплаты");
  }
}