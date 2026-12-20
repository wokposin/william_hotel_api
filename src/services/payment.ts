import axios from "axios";

const BASE_URL = process.env.SQUAD_BASE_URL;
const SECRET_KEY = process.env.SQUAD_SECRET_KEY;

// const PUBLIC_KEY = process.env.SQUAD_PUBLIC_KEY;

export const initiatePayment = async (data: {
  amount: number;
  email: string;
  callback_url: string;
  // reference: string;
}) => {


  // N/B: Amont is in kobo (convert to naira)
  const amount = data.amount * 100;

    const response = await axios.post(
      `${BASE_URL}/transaction/initiate`,
      {
        amount,
        email: data.email,
        currency: "NGN",
        "initiate_type": "inline",
        callback_url: data.callback_url,
      },
      {
        headers: {
          Authorization: `Bearer ${SECRET_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    // console.log(response.data)
    return response.data;
};


export const verifyTransactionService = async (reference: string) => {
    const response = await axios.get(
      `https://sandbox-api-d.squadco.com/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.SQUAD_SECRET_KEY}`,
        },
      }
    );

    return response.data;

};