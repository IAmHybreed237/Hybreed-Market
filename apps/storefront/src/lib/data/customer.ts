'use server';

import { HttpTypes } from '@medusajs/types';
import { revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';

import { sdk } from '../client';
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeAuthToken,
  removeCartId,
  setAuthToken
} from './cookies';

export const retrieveCustomer = async (): Promise<HttpTypes.StoreCustomer | null> => {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders) return null;

  const headers = {
    ...authHeaders
  };

  const next = {
    ...(await getCacheOptions('customers'))
  };

  return await (sdk.store.customers.me
    .query({
      fields: '*orders',
      fetchOptions: { headers, next, cache: 'force-cache' }
    } as never) as unknown as Promise<{ customer: HttpTypes.StoreCustomer }>)
    .then(({ customer }) => customer ?? null)
    .catch(() => null);
};

export const updateCustomer = async (body: HttpTypes.StoreUpdateCustomer) => {
  const headers = {
    ...(await getAuthHeaders())
  };

  const updateRes = await sdk.store.customers.me
    .mutate({ ...body, fetchOptions: { headers } })
    .then(({ customer }) => customer)
    .catch(err => {
      throw new Error(err.message);
    });

  const cacheTag = await getCacheTag('customers');
  revalidateTag(cacheTag);

  return updateRes;
};

export async function signup(formData: FormData) {
  const password = formData.get('password') as string;
  const customerForm = {
    email: formData.get('email') as string,
    first_name: formData.get('first_name') as string,
    last_name: formData.get('last_name') as string,
    phone: formData.get('phone') as string
  };

  try {
    const token = await (sdk.auth.$actorType.$authProvider.register
      .mutate({
        $actorType: 'customer',
        $authProvider: 'emailpass',
        email: customerForm.email,
        password: password
      } as never) as unknown as Promise<{ token: string }>)
      .then(({ token }) => token);

    await setAuthToken(token as string);

    const headers = {
      ...(await getAuthHeaders())
    };

    const { customer: createdCustomer } = await (sdk.store.customers.mutate({
      ...customerForm,
      fetchOptions: { headers }
    } as never) as unknown as Promise<{ customer: HttpTypes.StoreCustomer }>);

    const loginToken = await (sdk.auth.$actorType.$authProvider
      .mutate({
        $actorType: 'customer',
        $authProvider: 'emailpass',
        email: customerForm.email,
        password
      } as never) as unknown as Promise<{ token: string }>)
      .then(({ token }) => token);

    await setAuthToken(loginToken as string);

    const customerCacheTag = await getCacheTag('customers');
    revalidateTag(customerCacheTag);

    await transferCart();

    return createdCustomer;
  } catch (error: any) {
    return error.toString();
  }
}

/**
 * Phone-first signup: WhatsApp number becomes the account anchor.
 * Uses a deterministic synthetic email so the same number always maps to
 * the same account (re-login by phone works later without OTP).
 */
export async function signupWithPhone(input: {
  name: string;
  phone: string;
}): Promise<HttpTypes.StoreCustomer | string> {
  const digits = input.phone.replace(/\D/g, '');
  const local = digits.startsWith('237') ? digits.slice(3) : digits;
  if (!/^6\d{8}$/.test(local)) {
    return 'Enter a valid Cameroon phone number (6XX XXX XXX)';
  }
  const phone = `+237${local}`;
  const email = `${local}@hb.customer`;
  const password = `Hb${local}!k9`;

  const authHeaders = async () => ({
    ...(await getAuthHeaders())
  });

  try {
    // try register; if the number already has an account, fall through to login
    let token: string | null = null;
    try {
      token = await (sdk.auth.$actorType.$authProvider.register.mutate({
        $actorType: 'customer',
        $authProvider: 'emailpass',
        email,
        password
      } as never) as unknown as Promise<{ token: string }>).then(({ token }) => token);
    } catch {
      token = await (sdk.auth.$actorType.$authProvider.mutate({
        $actorType: 'customer',
        $authProvider: 'emailpass',
        email,
        password
      } as never) as unknown as Promise<{ token: string }>).then(({ token }) => token);
    }
    if (!token) return 'Signup failed';

    await setAuthToken(token);

    const headers = await authHeaders();
    const { customer } = await (sdk.store.customers.mutate({
      email,
      first_name: input.name.trim(),
      last_name: '',
      phone,
      fetchOptions: { headers }
    } as never) as unknown as Promise<{ customer: HttpTypes.StoreCustomer }>);

    const loginToken = await (sdk.auth.$actorType.$authProvider.mutate({
      $actorType: 'customer',
      $authProvider: 'emailpass',
      email,
      password
    } as never) as unknown as Promise<{ token: string }>).then(({ token }) => token);
    await setAuthToken(loginToken);

    const customerCacheTag = await getCacheTag('customers');
    revalidateTag(customerCacheTag);
    await transferCart();

    return customer;
  } catch (error: any) {
    return error?.toString?.() || 'Signup failed';
  }
}

export async function login(formData: FormData) {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  try {
    const token = await (sdk.auth.$actorType.$authProvider
      .mutate({ $actorType: 'customer', $authProvider: 'emailpass', email, password } as never) as unknown as Promise<{ token: string }>)
      .then(({ token }) => token);
    await setAuthToken(token as string);
    const customerCacheTag = await getCacheTag('customers');
    revalidateTag(customerCacheTag);

    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      message: (error as Error)?.message || 'Unable to log in. Please try again.'
    };
  }
}

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000';
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string;

const waAuthPost = async (path: string, body: Record<string, unknown>) => {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-publishable-api-key': PUBLISHABLE_KEY
    },
    body: JSON.stringify(body),
    cache: 'no-store'
  }).catch(() => null);
  const data = res ? ((await res.json().catch(() => ({}))) as Record<string, unknown>) : {};
  return { ok: res?.ok === true, data };
};

/** Same flow as the mobile app: POST /store/auth/whatsapp sends a 6-digit OTP. */
export async function requestWhatsAppCode(whatsapp: string) {
  const { ok, data } = await waAuthPost('/store/auth/whatsapp', { whatsapp });
  if (!ok || typeof data?.challenge_id !== 'string') {
    return {
      success: false as const,
      message: (data?.message as string) || 'Could not send the code',
      retryAfter: data?.retry_after as number | undefined
    };
  }
  return {
    success: true as const,
    challengeId: data.challenge_id as string,
    resendIn: data.resend_in as number | undefined,
    devOtp: data.dev_otp as string | undefined
  };
}

const finishWhatsAppLogin = async (token?: string) => {
  if (!token) return false;
  await setAuthToken(token);
  const customerCacheTag = await getCacheTag('customers');
  revalidateTag(customerCacheTag);
  await transferCart().catch(() => {});
  return true;
};

/**
 * POST /store/auth/whatsapp/verify — verifies the code (or completes signup
 * with `name` for new numbers) and stores the session cookie on success.
 */
export async function verifyWhatsAppCode(input: { challengeId: string; code?: string; name?: string }) {
  const { ok, data } = await waAuthPost('/store/auth/whatsapp/verify', {
    challenge_id: input.challengeId,
    ...(input.code ? { code: input.code } : {}),
    ...(input.name ? { name: input.name } : {})
  });
  if (!ok) {
    return {
      success: false as const,
      message: (data?.message as string) || 'Verification failed',
      attemptsLeft: data?.attempts_left as number | undefined
    };
  }
  if (data?.needs_name) return { success: true as const, needsName: true as const };
  if (!(await finishWhatsAppLogin(data?.token as string | undefined))) {
    return { success: false as const, message: 'Verification failed' };
  }
  return { success: true as const };
}

export async function signout() {
  await removeAuthToken();

  const customerCacheTag = await getCacheTag('customers');
  revalidateTag(customerCacheTag);

  await removeCartId();

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag);
  redirect(`/`);
}

export async function transferCart() {
  const cartId = await getCartId();

  if (!cartId) {
    return;
  }

  const headers = await getAuthHeaders();

  await sdk.store.carts.$id.customer.mutate({ $id: cartId, fetchOptions: { headers } });

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag);
}

export const addCustomerAddress = async (formData: FormData): Promise<any> => {
  const address = {
    address_name: formData.get('address_name') as string,
    first_name: formData.get('first_name') as string,
    last_name: formData.get('last_name') as string,
    company: formData.get('company') as string,
    address_1: formData.get('address_1') as string,
    city: formData.get('city') as string,
    postal_code: formData.get('postal_code') as string,
    country_code: formData.get('country_code') as string,
    phone: formData.get('phone') as string,
    province: formData.get('province') as string,
    is_default_billing: Boolean(formData.get('isDefaultBilling')),
    is_default_shipping: Boolean(formData.get('isDefaultShipping'))
  };

  const headers = {
    ...(await getAuthHeaders())
  };

  return (sdk.store.customers.me.addresses
    .mutate({ ...address, fetchOptions: { headers } } as never) as unknown as Promise<unknown>)
    .then(async () => {
      const customerCacheTag = await getCacheTag('customers');
      revalidateTag(customerCacheTag);
      return { success: true, error: null };
    })
    .catch(err => {
      return { success: false, error: err.toString() };
    });
};

export const deleteCustomerAddress = async (addressId: string): Promise<void> => {
  const headers = {
    ...(await getAuthHeaders())
  };

  await (sdk.store.customers.me.addresses.$addressId
    .delete({ $addressId: addressId, fetchOptions: { headers } } as never) as unknown as Promise<unknown>)
    .then(async () => {
      const customerCacheTag = await getCacheTag('customers');
      revalidateTag(customerCacheTag);
      return { success: true, error: null };
    })
    .catch(err => {
      return { success: false, error: err.toString() };
    });
};

export const updateCustomerAddress = async (formData: FormData): Promise<any> => {
  const addressId = formData.get('addressId') as string;

  if (!addressId) {
    return { success: false, error: 'Address ID is required' };
  }

  const address = {
    address_name: formData.get('address_name') as string,
    first_name: formData.get('first_name') as string,
    last_name: formData.get('last_name') as string,
    company: formData.get('company') as string,
    address_1: formData.get('address_1') as string,
    address_2: formData.get('address_2') as string,
    city: formData.get('city') as string,
    postal_code: formData.get('postal_code') as string,
    province: formData.get('province') as string,
    country_code: formData.get('country_code') as string
  } as HttpTypes.StoreUpdateCustomerAddress;

  const phone = formData.get('phone') as string;

  if (phone) {
    address.phone = phone;
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return (sdk.store.customers.me.addresses.$addressId
    .mutate({ $addressId: addressId, ...address, fetchOptions: { headers } } as never) as unknown as Promise<unknown>)
    .then(async () => {
      const customerCacheTag = await getCacheTag('customers');
      revalidateTag(customerCacheTag);
      return { success: true, error: null };
    })
    .catch(err => {
      return { success: false, error: err.toString() };
    });
};

export const updateCustomerPassword = async (password: string, token: string): Promise<any> => {
  const res = await (sdk.auth.$actorType.$authProvider.update
    .mutate({
      $actorType: 'customer',
      $authProvider: 'emailpass',
      password,
      fetchOptions: { headers: { authorization: `Bearer ${token}` } }
    } as never) as unknown as Promise<unknown>)
    .then(async () => {
      await removeAuthToken();
      const customerCacheTag = await getCacheTag('customers');
      revalidateTag(customerCacheTag);
      return { success: true, error: null };
    })
    .catch((err: any) => {
      return { success: false, error: err.toString() };
    });

  return res;
};

export const sendResetPasswordEmail = async (email: string) => {
  const res = await (sdk.auth.$actorType.$authProvider.resetPassword
    .mutate({
      $actorType: 'customer',
      $authProvider: 'emailpass',
      identifier: email
    } as never) as unknown as Promise<unknown>)
    .then(() => {
      return { success: true, error: null };
    })
    .catch((err: any) => {
      return { success: false, error: err.toString() };
    });

  return res;
};
