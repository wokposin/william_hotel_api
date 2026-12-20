import {
  AuthenticatorTransportFuture,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  RegistrationResponseJSON,
  AuthenticationResponseJSON ,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import storage from "../db/storage";
import { buildLoginResponse, completeUserLogin } from "../utils/login-function";


export const generatePasskeyRegistrationOptionSevice = async (
  userId: string
) => {
  // 1. Find the user and all previously registered passkeys
  const user = await storage.prisma.user.findUnique({
    where: {
      id: userId,
    },
    include: {
      passkeys: true,
    },
  });

  // 2. Ensure the user exists
  if (!user) {
    throw new Error("User not found");
  }

  // 3. Generate WebAuthn registration options

  const options = await generateRegistrationOptions({
    rpName: process.env.RP_NAME!,
    rpID: process.env.RP_ID!,

    userID: new TextEncoder().encode(user.id),
    userName: user.email,
    userDisplayName: `${user.firstName} ${user.lastName}`,
    
    timeout: 60000,

    attestationType: "none",

    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
    
    // Prevent registering the same authenticator twice
    excludeCredentials: user.passkeys.map((passkey) => ({
      id: passkey.credentialId,
      type: "public-key",
      transports:
        passkey.transports as AuthenticatorTransportFuture[] | undefined,
    })),
  });

  // 4. Save the generated challenge
  await storage.prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      passkeyChallenge: options.challenge,
    },
  });

  // 5. Return the options to the frontend
  return options;
};


export async function verifyPasskeyService(
  userId: string,
  registrationResponse: RegistrationResponseJSON
) {

  // 1. Get user
  const user = await storage.prisma.user.findUnique({
    where: {
      id: userId,
    },
  });

  if (!user) {
    throw new Error("User not found");
  }

  // 2. Get challenge
  const expectedChallenge = user.passkeyChallenge;

  if (!expectedChallenge) {
    throw new Error("Registration challenge expired.");
  }

  // 3. Verify registration
  const verification = await verifyRegistrationResponse({
    response: registrationResponse,
    expectedChallenge,
    expectedOrigin: process.env.WEB_ORIGIN!,
    expectedRPID: process.env.RP_ID!,
  });

  // console.log(verification,"\n\n\n", registrationResponse)

  if (!verification.verified || !verification.registrationInfo) {
    throw new Error("Registration verification failed.");
  }

  if (!verification.verified || !verification.registrationInfo) {
    throw new Error("Registration verification failed.");
  }

  const {
    credential,
    credentialBackedUp,
    credentialDeviceType,
  } = verification.registrationInfo;

  // 4. Save passkey
  const passkey = await storage.prisma.passkey.create({
    data: {
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey),
      counter: credential.counter,
      transports: registrationResponse.response.transports ?? [],
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,

      // Optional: you can update this later if the user gives it a name
      deviceName: null,
      lastUsedAt: new Date(),
      userId: user.id,
      hotelId: user.hotelId,
    },
  });

  // 5. Clear challenge
  await storage.prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      passkeyChallenge: null,
    },
  });

  return;

  // return passkey;
};



export const generatePasskeyAuthenticationOptionService = async (
  userId: string
) => {
  // Get all passkeys registered by the user
  const passkeys = await storage.prisma.passkey.findMany({
    where: {
      userId,
    },
  });

  if (passkeys.length === 0) {
    throw new Error("No passkeys registered for this user.");
  }

  // Generate authentication options
  const options = await generateAuthenticationOptions({
    rpID: process.env.RP_ID!,
    userVerification: "required",

    allowCredentials: passkeys.map((passkey) => ({
      id: passkey.credentialId,
      transports: Array.isArray(passkey.transports)
        ? (passkey.transports as AuthenticatorTransportFuture[])
        : undefined,
    })),
  });

  // Save the challenge for verification
  await storage.prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      passkeyChallenge: options.challenge,
    },
  });

  return options;
};


export const verifyPasskeyAuthenticationService = async (
  response: AuthenticationResponseJSON
) => {
  // 1. Find the passkey
const passkey = await storage.prisma.passkey.findUnique({
  where: {
    credentialId: response.id,
  },
  include: {
    user: {
      include: {
        permissions: true,
        hotel: {
          include: {
            hotelSettings: true,
          },
        },
      },
    },
  },
});

  if (!passkey) {
    throw new Error("Passkey not found.");
  }

  const user = passkey.user;

  if (!user.passkeyChallenge) {
    throw new Error("Authentication challenge not found.");
  }

  // 2. Verify authentication
  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge: user.passkeyChallenge,
    expectedOrigin: process.env.WEB_ORIGIN!,
    expectedRPID: process.env.RP_ID!,

    credential: {
      id: passkey.credentialId,
      publicKey: passkey.publicKey,
      counter: passkey.counter,
      transports: passkey.transports as any,
    },
  });

  if (!verification.verified) {
    throw new Error("Authentication failed.");
  }

  // 3. Update counter
  await storage.prisma.passkey.update({
    where: {
      id: passkey.id,
    },
    data: {
      counter: verification.authenticationInfo.newCounter,
      lastUsedAt: new Date(),
    },
  });

  // 4. Clear challenge
  await storage.prisma.user.update({
    where: {
      id: user.id,
    },
    data: {
      passkeyChallenge: null,
    },
  });

  const hotel = user.hotel;

if (!hotel) {
  throw new Error("Hotel not found.");
}

const hotelSetting = hotel.hotelSettings;

    const { token, leaveUsedDays } = await completeUserLogin(user, hotel);

   const loginResponse = buildLoginResponse(
      user, hotel, token, hotelSetting, leaveUsedDays
    );

  return loginResponse ;
};